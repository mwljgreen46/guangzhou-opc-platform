// ===== 枚举 =====
export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  LOCKED = 'LOCKED',
}

export enum OrgStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export enum ApplicationStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum PolicyStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
}

export enum WalletLedgerBizType {
  GRANT = 'GRANT',
  CONSUME = 'CONSUME',
  ADJUST = 'ADJUST',
  REFUND = 'REFUND',
  EXPIRE = 'EXPIRE',
}

export enum InvokeType {
  MODEL = 'MODEL',
  SKILL = 'SKILL',
}

export enum UsageStatus {
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  PENDING = 'PENDING',
}

export enum TicketStatus {
  NEW = 'NEW',
  ASSIGNED = 'ASSIGNED',
  PROCESSING = 'PROCESSING',
  PENDING_INFO = 'PENDING_INFO',
  CLOSED = 'CLOSED',
}

export enum TicketPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export enum BookingStatus {
  BOOKED = 'BOOKED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

// ===== 角色 =====
export enum UserRole {
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
  DISTRICT_ADMIN = 'DISTRICT_ADMIN',
  PARK_ADMIN = 'PARK_ADMIN',
  SERVICE_STAFF = 'SERVICE_STAFF',
  ORG_ADMIN = 'ORG_ADMIN',
  ORG_MEMBER = 'ORG_MEMBER',
  GOV_OBSERVER = 'GOV_OBSERVER',
}

// ===== 错误码 =====
export const ErrorCode = {
  AUTH_401: 'AUTH_401',
  AUTH_403: 'AUTH_403',
  APP_404: 'APP_404',
  APP_409: 'APP_409',
  WALLET_409: 'WALLET_409',
  MP_502: 'MP_502',
  VALID_400: 'VALID_400',
} as const;

// ===== API 响应包装 =====
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
  };
}

// ===== 模型调用相关 DTO =====
export interface InvokeModelDto {
  conversationId?: string;
  prompt: string;
  temperature?: number;
  maxTokens?: number;
}

export interface InvokeResult {
  requestId: string;
  traceId: string;
  status: UsageStatus;
  content?: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  error?: string;
}

export interface UsageCallbackDto {
  requestId: string;
  traceId: string;
  invokeType: InvokeType;
  targetKey: string;
  userId: string;
  organizationId?: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  status: UsageStatus;
  finishedAt: string;
}
