import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-key',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, serviceRoleKey)

    const deviceKey = req.headers.get('x-device-key')
    if (!deviceKey) {
      return new Response(JSON.stringify({ error: 'Missing x-device-key header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Verify device exists
    const { data: device, error: deviceError } = await supabase
      .from('devices')
      .select('id, name')
      .eq('device_key', deviceKey)
      .single()

    if (deviceError || !device) {
      return new Response(JSON.stringify({ error: 'Invalid device key' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body = await req.json()
    const { voltage, current, power, energy } = body

    if (voltage == null || current == null || power == null || energy == null) {
      return new Response(JSON.stringify({ error: 'Missing required fields: voltage, current, power, energy' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Insert energy reading
    const { error: insertError } = await supabase
      .from('energy_readings')
      .insert({
        voltage: Number(voltage),
        current: Number(current),
        power: Number(power),
        energy: Number(energy),
        timestamp: new Date().toISOString(),
        device_id: device.id,
      })

    if (insertError) {
      throw insertError
    }

    // Update device last seen
    await supabase
      .from('devices')
      .update({ status: 'online', last_seen_at: new Date().toISOString() })
      .eq('id', device.id)

    return new Response(JSON.stringify({ success: true, device: device.name }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
