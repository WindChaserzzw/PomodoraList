export type ServiceErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT'

export class ServiceError extends Error {
  constructor(
    readonly code: ServiceErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'ServiceError'
  }
}
