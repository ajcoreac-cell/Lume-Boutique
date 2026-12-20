import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Tu fórmula exacta de AppSheet para mostrarla en tiempo real
export function calcularPrecioSugerido(costo) {
  const c = Number(costo) || 0;
  if (c <= 0) return 0;

  if (c <= 150) {
    return Math.round((c / 0.6) / 10) * 10;
  } else {
    const ganancia = 300 + ((c - 200) * (440 - 300)) / (550 - 200);
    return Math.round((c + ganancia) / 50) * 50;
  }
}
