// supabase/functions/send-wa-h1/index.ts
// Deploy via: supabase functions deploy send-wa-h1
// Jadwalkan via Supabase Cron (pg_cron): 0 1 * * * (08:00 WIB setiap hari)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async () => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const { data: schedules, error } = await supabase
    .from('control_schedules')
    .select('*')
    .eq('date', tomorrow)
    .eq('status', 'Terjadwal');

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  let sent = 0;
  for (const s of (schedules || [])) {
    const phone = String(s.phone || '').replace(/\D/g, '').replace(/^0/, '62');
    if (!phone) continue;
    const message = `Halo Bapak/Ibu ${s.name},\n\nIni pengingat H-1 kontrol kesehatan dari *G-Health Care — PT. Graha Prima Energy*:\n• Agenda: ${s.type}\n• Jadwal: ${s.date} jam ${s.time} WIB (${s.room})\n\nMohon konfirmasi kehadiran Anda. Terima kasih!`;

    const res = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: { Authorization: Deno.env.get('FONNTE_TOKEN') || '' },
      body: new URLSearchParams({ target: phone, message })
    });
    if (res.ok) sent++;
  }

  return new Response(JSON.stringify({ sent, total: schedules?.length || 0 }), {
    headers: { 'Content-Type': 'application/json' },
    status: 200
  });
});
