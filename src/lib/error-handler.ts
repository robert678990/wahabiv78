export enum OperationType {
  READ = 'read',
  WRITE = 'write',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  UPDATE = 'update',
  CREATE = 'create'
}

export function handleFirestoreError(error: any, operation?: OperationType, collection?: string) {
  console.error(`Supabase error${operation ? ` [${operation}]` : ''}${collection ? ` on ${collection}` : ''}:`, error);
}
