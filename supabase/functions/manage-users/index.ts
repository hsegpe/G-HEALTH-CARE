// supabase/functions/manage-users/index.ts
// Deploy: supabase functions deploy manage-users
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const sbUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

    const authHeader = req.headers.get('Authorization') || ''
    const callerClient = createClient(sbUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
    const { data: { user: caller } } = await callerClient.auth.getUser()
    if (!caller) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders })

    const adminClient = createClient(sbUrl, serviceKey)
    const callerRole = caller.user_metadata?.role || ''
    const { data: callerProf } = await adminClient.from('user_profiles').select('role').eq('email', caller.email).maybeSingle()
    const effectiveRole = callerProf?.role || callerRole
    if (!['admin', 'dokter', 'hr'].includes(effectiveRole)) {
      return new Response(JSON.stringify({ error: 'Hanya Admin yang diizinkan.' }), { status: 403, headers: corsHeaders })
    }

    const body = await req.json()
    if (body.action === 'create') {
      const { email, password, full_name, role } = body
      const { data, error } = await adminClient.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name, role }
      })
      if (error) throw error
      await adminClient.from('user_profiles').upsert({
        id: data.user.id, email, full_name, role
      }, { onConflict: 'email' })
      return new Response(JSON.stringify({ ok: true, user: data.user }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }
    if (body.action === 'reset_password') {
      const { user_id, new_password } = body
      const { error } = await adminClient.auth.admin.updateUserById(user_id, { password: new_password })
      if (error) throw error
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }
    if (body.action === 'update_role') {
      const { user_id, email, full_name, role } = body
      if (user_id && !String(user_id).startsWith('usr-')) {
        await adminClient.auth.admin.updateUserById(user_id, { user_metadata: { full_name, role } })
      }
      await adminClient.from('user_profiles').upsert({ id: user_id, email, full_name, role }, { onConflict: 'email' })
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }
    if (body.action === 'delete') {
      const { user_id, email } = body
      if (user_id && !String(user_id).startsWith('usr-')) {
        await adminClient.auth.admin.deleteUser(user_id)
      }
      await adminClient.from('user_profiles').delete().eq('email', email)
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }
    return new Response(JSON.stringify({ error: 'Action tidak dikenal' }), { status: 400, headers: corsHeaders })
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err.message || err) }), { status: 400, headers: corsHeaders })
  }
})
