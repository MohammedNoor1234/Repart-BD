export type CourierProviderId = 'steadfast' | 'pathao';

export type CourierMode = 'sandbox' | 'live' | 'unconfigured';

export interface CourierConfigStatus {
  provider: CourierProviderId;
  label: string;
  configured: boolean;
  mode: CourierMode;
  missingEnvVars: string[];
  baseUrl: string;
}

export interface CreateCourierShipmentInput {
  invoice: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  codAmountBdt: number;
  note?: string;
  itemWeightKg?: number;
  itemDescription?: string;
}

export interface CreateCourierShipmentResult {
  ok: boolean;
  provider: CourierProviderId;
  status: 'created' | 'unconfigured' | 'failed';
  consignmentId?: string;
  trackingCode?: string;
  message: string;
}

export type MappedShipmentStatus =
  | 'pending'
  | 'packed'
  | 'dispatched'
  | 'in_transit'
  | 'delivered'
  | 'returned'
  | 'failed';

export interface TrackCourierShipmentResult {
  ok: boolean;
  provider: CourierProviderId;
  status: 'ok' | 'unconfigured' | 'failed';
  rawStatus?: string;
  mappedStatus?: MappedShipmentStatus;
  message: string;
}

export interface CourierAdapter {
  readonly id: CourierProviderId;
  readonly label: string;
  getConfigStatus(): CourierConfigStatus;
  createShipment(input: CreateCourierShipmentInput): Promise<CreateCourierShipmentResult>;
  trackByCode(trackingCode: string): Promise<TrackCourierShipmentResult>;
}
