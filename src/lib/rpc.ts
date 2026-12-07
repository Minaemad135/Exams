import { getSupabaseClient } from '@/lib/supabase'

export type RpcFailure = { ok: false; error: string }
export type RpcSuccess<T = undefined> = { ok: true; data?: T }
export type RpcResult<T = undefined> = RpcSuccess<T> | RpcFailure
export type RpcResultWithData<T> = { ok: true; data: T } | RpcFailure

export class RpcError extends Error {
  readonly code?: string
  readonly details?: string
  readonly hint?: string

  constructor(
    message: string,
    options: { code?: string; details?: string; hint?: string } = {},
  ) {
    super(message)
    this.name = 'RpcError'
    this.code = options.code
    this.details = options.details
    this.hint = options.hint
  }
}

export async function callRpc<T>(
  functionName: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await getSupabaseClient().rpc(functionName, args)

  if (error) {
    throw new RpcError(error.message, {
      code: error.code,
      details: error.details,
      hint: error.hint,
    })
  }

  return data as T
}

export function isRpcFailure(result: RpcResult<unknown>): result is RpcFailure {
  return result.ok === false
}
