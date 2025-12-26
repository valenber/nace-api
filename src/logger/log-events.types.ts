export type SystemEventName =
  | 'app_ready'
  | 'app_start_failed'
  | 'app_starting'
  | 'cache_read_failed'
  | 'cache_write_failed'
  | 'cache_invalidation_failed'
  | 'cors_blocked'
  | 'cors_config_error'
  | 'embedding_generation_failed'
  | 'security_config_error'
  | 'similarity_search_failed'
  | 'subscription_created'
  | 'trust_proxy_enabled';

export type RequestEventName = 'http_error' | 'http_client_error';

export type AuthEventName =
  | 'account_created'
  | 'login_failed'
  | 'login_success'
  | 'logout'
  | 'registration_requested'
  | 'set_password_failed'
  | 'token_refresh_failed'
  | 'token_refreshed'
  | 'token_validation_failed';

export type SecurityEventName =
  | 'api_key_created'
  | 'api_key_revoked'
  | 'email_failed'
  | 'email_missing_in_request'
  | 'email_sent'
  | 'email_transport_verification_failed'
  | 'hibp_check_failed'
  | 'hibp_check_skipped'
  | 'rate_limit_exceeded'
  | 'subscription_limit_exceeded'
  | 'subscription_not_found'
  | 'weak_password_detected';

type LogEventName =
  | SystemEventName
  | RequestEventName
  | AuthEventName
  | SecurityEventName;

interface LogEvent {
  event: LogEventName;
  context?: Record<string, unknown>;
  anomaly?: boolean; // the 'should never happen' flag
  ip?: string;
}

export interface SystemEvent extends LogEvent {
  event: SystemEventName;
}

export interface RequestEvent extends LogEvent {
  event: RequestEventName;
  method: string;
  url: string;
}

export interface AuthEvent extends LogEvent {
  event: AuthEventName;
  userId?: string;
}

export interface SecurityEvent extends LogEvent {
  event: SecurityEventName;
  userId?: string;
}
