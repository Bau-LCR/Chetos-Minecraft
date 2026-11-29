import { getSupabase } from './supabase';

export interface ProvisionRequest {
  name: string;
  version: string;
  software: 'vanilla' | 'paper' | 'purpur' | 'fabric' | 'forge' | 'neoforge' | 'quilt';
  memoryMb: number;
}
export interface ProvisionResponse {
  status: 'awaiting_provider';
  message: string;
  request: { id: string; status: string; created_at: string };
}

/**
 * Sends an authenticated request to the backend queue.
 * This does NOT provision a real host until a compatible provider is configured.
 */
export async function submitProvisionRequest(input: ProvisionRequest): Promise<ProvisionResponse> {
  const sb = await getSupabase();
  if (!sb) throw new Error('Supabase no está configurado.');
  const { data: session } = await sb.auth.getSession();
  if (!session.session) throw new Error('Iniciá sesión para enviar la solicitud.');
  const { data, error } = await sb.functions.invoke('server-provision', { body: {
    name: input.name.trim(), edition: 'java', version: input.version,
    software: input.software, memoryMb: input.memoryMb,
  } });
  if (error) throw new Error(error.message || 'No se pudo enviar la solicitud.');
  if (!data || data.status !== 'awaiting_provider' || !data.request?.id)
    throw new Error('El backend respondió de forma inesperada; no se confirma la solicitud.');
  return data as ProvisionResponse;
}
