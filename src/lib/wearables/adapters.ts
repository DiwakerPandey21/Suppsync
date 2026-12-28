import { WearableDevice, WearableAdapter } from './types';

interface BluetoothCharacteristicLike {
    readValue(): Promise<DataView>;
}

interface BluetoothServiceLike {
    getCharacteristic(name: string): Promise<BluetoothCharacteristicLike>;
}

interface BluetoothGattServerLike {
    connected: boolean;
    connect(): Promise<BluetoothGattServerLike>;
    disconnect(): void;
    getPrimaryService(name: string): Promise<BluetoothServiceLike>;
}

interface BluetoothDeviceLike {
    id?: string;
    name?: string;
    gatt?: BluetoothGattServerLike;
}

interface NavigatorWithBluetooth {
    bluetooth?: {
        requestDevice(options: {
            filters: Array<{ services: string[] }>;
            optionalServices?: string[];
        }): Promise<BluetoothDeviceLike>;
    };
}

// Helper to check Web Bluetooth availability
export const isWebBluetoothSupported = (): boolean => {
    return typeof window !== 'undefined' && 'navigator' in window && 'bluetooth' in navigator;
};

// Generic BLE Device Adapter
export class GenericBleAdapter implements WearableAdapter {
    deviceInfo: WearableDevice;
    private bleDevice: BluetoothDeviceLike | null = null;
    private gattServer: BluetoothGattServerLike | null = null;

    constructor(device: WearableDevice) {
        this.deviceInfo = { ...device };
    }

    async connect(): Promise<WearableDevice> {
        if (!isWebBluetoothSupported()) {
            this.deviceInfo.connectionStatus = 'Unsupported Browser';
            this.deviceInfo.healthState = 'Error';
            throw new Error('Web Bluetooth is not supported in this browser.');
        }

        try {
            this.deviceInfo.connectionStatus = 'Searching';

            const options = {
                filters: [{ services: ['heart_rate'] }],
                optionalServices: ['battery_service', 'device_information'],
            };

            const nav = navigator as unknown as NavigatorWithBluetooth;
            if (!nav.bluetooth) {
                throw new Error('Web Bluetooth is not available.');
            }

            this.bleDevice = await nav.bluetooth.requestDevice(options);

            this.deviceInfo.connectionStatus = 'Pairing';
            this.deviceInfo.name = this.bleDevice.name || this.deviceInfo.name;

            if (!this.bleDevice.gatt) {
                throw new Error('GATT server unavailable on selected device.');
            }

            this.gattServer = await this.bleDevice.gatt.connect();

            this.deviceInfo.connectionStatus = 'Connected';
            this.deviceInfo.healthState = 'Excellent';
            this.deviceInfo.rssi = 4;
            this.deviceInfo.connectionQuality = 'Excellent';
            this.deviceInfo.lastSyncTime = new Date().toLocaleTimeString();

            try {
                const batteryService = await this.gattServer.getPrimaryService('battery_service');
                const batteryChar = await batteryService.getCharacteristic('battery_level');
                const batteryVal = await batteryChar.readValue();
                this.deviceInfo.batteryLevel = batteryVal.getUint8(0);
            } catch {
                this.deviceInfo.batteryLevel = undefined;
            }

            try {
                const infoService = await this.gattServer.getPrimaryService('device_information');
                const firmwareChar = await infoService.getCharacteristic('firmware_revision_string');
                const firmwareVal = await firmwareChar.readValue();
                const decoder = new TextDecoder('utf-8');
                this.deviceInfo.firmwareVersion = decoder.decode(firmwareVal);
            } catch {
                this.deviceInfo.firmwareVersion = undefined;
            }

            return this.deviceInfo;
        } catch (err: unknown) {
            console.error('BLE Connection error:', err);
            const errName = err instanceof Error ? err.name : '';
            if (errName === 'NotFoundError' || errName === 'SecurityError') {
                this.deviceInfo.connectionStatus = 'Permission Denied';
            } else {
                this.deviceInfo.connectionStatus = 'Failed';
            }
            this.deviceInfo.healthState = 'Error';
            throw err;
        }
    }

    async disconnect(): Promise<WearableDevice> {
        if (this.gattServer && this.gattServer.connected) {
            this.gattServer.disconnect();
        }
        this.deviceInfo.connectionStatus = 'Disconnected';
        this.deviceInfo.healthState = 'Offline';
        return this.deviceInfo;
    }

    async sync(): Promise<WearableDevice> {
        if (!this.gattServer || !this.gattServer.connected) {
            this.deviceInfo.connectionStatus = 'Disconnected';
            throw new Error('Device is not connected.');
        }

        this.deviceInfo.healthState = 'Updating';

        try {
            const hrService = await this.gattServer.getPrimaryService('heart_rate');
            const hrChar = await hrService.getCharacteristic('heart_rate_measurement');
            const hrVal = await hrChar.readValue();

            const flags = hrVal.getUint8(0);
            const rate16 = flags & 0x01;
            const heartRate = rate16 ? hrVal.getUint16(1, true) : hrVal.getUint8(1);

            if (!this.deviceInfo.metrics) this.deviceInfo.metrics = {};
            this.deviceInfo.metrics.heartRate = heartRate;
            this.deviceInfo.lastSyncTime = new Date().toLocaleTimeString();
            this.deviceInfo.healthState = 'Excellent';

            this.deviceInfo.dataImportedCount = (this.deviceInfo.dataImportedCount || 0) + 1;
        } catch {
            this.deviceInfo.healthState = 'Good';
        }

        return this.deviceInfo;
    }

    getDiagnostics(): Record<string, unknown> {
        return {
            bluetoothVersion: 'BLE (Web Bluetooth)',
            services: ['heart_rate (0x180D)', 'battery_service (0x180F)', 'device_information (0x180A)'],
            uuid: this.bleDevice?.id || 'N/A',
            rssi: this.deviceInfo.rssi ? `-${100 - this.deviceInfo.rssi * 10} dBm` : 'N/A',
            syncAttempts: this.deviceInfo.dataImportedCount || 0,
            connected: this.gattServer?.connected || false,
            errors: [],
        };
    }
}

// Future OAuth Cloud Connector
export class CloudOauthConnector implements WearableAdapter {
    deviceInfo: WearableDevice;

    constructor(device: WearableDevice) {
        this.deviceInfo = { ...device };
    }

    async connect(): Promise<WearableDevice> {
        this.deviceInfo.connectionStatus = 'Permission Denied';
        this.deviceInfo.healthState = 'Error';
        throw new Error('This integration requires registered OAuth API credentials before connecting.');
    }

    async disconnect(): Promise<WearableDevice> {
        this.deviceInfo.connectionStatus = 'Disconnected';
        this.deviceInfo.healthState = 'Offline';
        return this.deviceInfo;
    }

    async sync(): Promise<WearableDevice> {
        throw new Error('OAuth authentication token is not active.');
    }

    getDiagnostics(): Record<string, unknown> {
        return {
            connectionType: 'Cloud OAuth 2.0',
            endpoint: `https://api.${this.deviceInfo.manufacturer.toLowerCase()}.com/v1`,
            status: 'Pending API credentials configuration',
            syncAttempts: 0,
            errors: ['OAuth Client ID Missing'],
        };
    }
}

// Future Mobile Bridge Companion
export class MobileBridgeConnector implements WearableAdapter {
    deviceInfo: WearableDevice;

    constructor(device: WearableDevice) {
        this.deviceInfo = { ...device };
    }

    async connect(): Promise<WearableDevice> {
        this.deviceInfo.connectionStatus = 'Failed';
        this.deviceInfo.healthState = 'Error';
        throw new Error('Mobile companion app is required to sync HealthKit or Health Connect metrics.');
    }

    async disconnect(): Promise<WearableDevice> {
        this.deviceInfo.connectionStatus = 'Disconnected';
        this.deviceInfo.healthState = 'Offline';
        return this.deviceInfo;
    }

    async sync(): Promise<WearableDevice> {
        throw new Error('Mobile companion channel not bridged.');
    }

    getDiagnostics(): Record<string, unknown> {
        return {
            bridgeType: 'OS Native Framework (HealthKit / Health Connect)',
            companionPackage: 'com.suppsync.mobile',
            bridgedNode: 'Bridge Inactive',
            errors: ['Companion bridge inactive'],
        };
    }
}

// Developer Device Simulator
export class DemoDeviceSimulator implements WearableAdapter {
    deviceInfo: WearableDevice;

    constructor(device: WearableDevice) {
        this.deviceInfo = { ...device };
    }

    async connect(): Promise<WearableDevice> {
        this.deviceInfo.connectionStatus = 'Searching';
        await new Promise((resolve) => setTimeout(resolve, 600));

        this.deviceInfo.connectionStatus = 'Pairing';
        await new Promise((resolve) => setTimeout(resolve, 400));

        this.deviceInfo.connectionStatus = 'Connected';
        this.deviceInfo.healthState = 'Excellent';
        this.deviceInfo.batteryLevel = 94;
        this.deviceInfo.rssi = 4;
        this.deviceInfo.connectionQuality = 'Excellent';
        this.deviceInfo.lastSyncTime = new Date().toLocaleTimeString();
        this.deviceInfo.firmwareVersion = '1.0.0-sim';
        this.deviceInfo.latestFirmwareVersion = '1.0.0-sim';
        this.deviceInfo.firmwareStatus = 'Up To Date';
        this.deviceInfo.lastFirmwareCheck = new Date().toLocaleDateString();

        this.deviceInfo.metrics = {
            heartRate: 72,
            hrv: 58,
            bloodOxygen: 99,
            bodyTemperature: 36.6,
            sleepHours: 7.8,
            recoveryScore: 84,
            stressLevel: 25,
            respirationRate: 14,
            caloriesBurned: 450,
            steps: 8420,
            workoutMinutes: 45,
            vo2Max: 48,
            restingHeartRate: 58,
            weight: 74.5,
        };

        return this.deviceInfo;
    }

    async disconnect(): Promise<WearableDevice> {
        this.deviceInfo.connectionStatus = 'Disconnected';
        this.deviceInfo.healthState = 'Offline';
        return this.deviceInfo;
    }

    async sync(): Promise<WearableDevice> {
        this.deviceInfo.healthState = 'Updating';
        await new Promise((resolve) => setTimeout(resolve, 400));

        this.deviceInfo.lastSyncTime = new Date().toLocaleTimeString();
        this.deviceInfo.healthState = 'Excellent';

        if (this.deviceInfo.metrics) {
            this.deviceInfo.metrics.heartRate = Math.floor(65 + Math.random() * 25);
            this.deviceInfo.metrics.hrv = Math.floor(50 + Math.random() * 20);
            this.deviceInfo.metrics.caloriesBurned = (this.deviceInfo.metrics.caloriesBurned || 450) + Math.floor(Math.random() * 10);
            this.deviceInfo.metrics.steps = (this.deviceInfo.metrics.steps || 8420) + Math.floor(Math.random() * 50);
            this.deviceInfo.metrics.recoveryScore = Math.floor(70 + Math.random() * 25);
        }

        this.deviceInfo.dataImportedCount = (this.deviceInfo.dataImportedCount || 0) + 12;

        return this.deviceInfo;
    }

    getDiagnostics(): Record<string, unknown> {
        return {
            connectionType: 'Virtual Simulation Interface',
            engineVersion: 'SuppSync Simulator',
            uuid: 'suppsync-simulator',
            rssi: '-42 dBm',
            latency: '2ms',
            syncAttempts: this.deviceInfo.dataImportedCount || 1,
            connected: this.deviceInfo.connectionStatus === 'Connected',
            errors: [],
        };
    }
}
