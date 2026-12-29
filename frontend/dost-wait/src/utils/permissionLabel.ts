const KNOWN_OPERATIONS = new Set([
  'submit',
  'view',
  'view-own',
  'view-all',
  'assign',
  'update-assigned',
  'complete',
  'manage',
  'priority-review',
])

function titleWords(value: string): string {
  return value
    .split(/[.-]/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export function permissionLabel(permissionName: string): string {
  const [resource, ...operationParts] = permissionName.split('.')
  if (!operationParts.length) return titleWords(resource)

  const operationKey = operationParts.join('-')
  const operation = titleWords(operationKey)
  if (!KNOWN_OPERATIONS.has(operationKey)) return operation

  if (resource === 'requests') {
    if (operationKey === 'submit') return `Request ${operation}`
    return `${operation} Request`
  }

  return `${operation} ${titleWords(resource)}`
}
