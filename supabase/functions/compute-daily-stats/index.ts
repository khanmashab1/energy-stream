import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, serviceRoleKey)

    // Get the date to calculate for (default: today)
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {}
    const targetDate = body.date || new Date().toISOString().split('T')[0]

    // Fetch all readings for the target date
    const dayStart = `${targetDate}T00:00:00.000Z`
    const dayEnd = `${targetDate}T23:59:59.999Z`

    const { data: readings, error: readError } = await supabase
      .from('energy_readings')
      .select('*')
      .gte('timestamp', dayStart)
      .lte('timestamp', dayEnd)
      .order('timestamp', { ascending: true })

    if (readError) throw readError

    if (!readings || readings.length === 0) {
      return new Response(JSON.stringify({ message: 'No readings for this date', date: targetDate }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Group by device_id (null = sheet data)
    const grouped: Record<string, typeof readings> = {}
    for (const r of readings) {
      const key = r.device_id || '__sheet__'
      if (!grouped[key]) grouped[key] = []
      grouped[key].push(r)
    }

    const results = []

    for (const [deviceKey, deviceReadings] of Object.entries(grouped)) {
      // Data cleaning: remove invalid readings
      const cleaned = deviceReadings.filter(r => {
        const v = Number(r.voltage)
        const c = Number(r.current)
        const p = Number(r.power)
        return v >= 100 && c >= 0 && p >= 0
      })

      if (cleaned.length === 0) continue

      const voltages = cleaned.map(r => Number(r.voltage))
      const powers = cleaned.map(r => Number(r.power))
      const energies = cleaned.map(r => Number(r.energy))

      // Remove outliers using 3 standard deviation filter for power
      const avgPower = powers.reduce((a, b) => a + b, 0) / powers.length
      const stdPower = Math.sqrt(powers.reduce((sum, p) => sum + (p - avgPower) ** 2, 0) / powers.length)
      
      const validIndices = powers.map((p, i) => 
        Math.abs(p - avgPower) <= 3 * stdPower ? i : -1
      ).filter(i => i >= 0)

      const cleanVoltages = validIndices.map(i => voltages[i])
      const cleanPowers = validIndices.map(i => powers[i])
      const cleanEnergies = validIndices.map(i => energies[i])

      // Calculate daily stats
      const energyStart = cleanEnergies[0]
      const energyEnd = cleanEnergies[cleanEnergies.length - 1]
      let totalKwh = energyEnd - energyStart

      // If energy didn't increase (cumulative reset or issue), estimate from avg power
      if (totalKwh <= 0) {
        const hoursSpan = (new Date(cleaned[cleaned.length - 1].timestamp).getTime() - 
                          new Date(cleaned[0].timestamp).getTime()) / 3600000
        const avgP = cleanPowers.reduce((a, b) => a + b, 0) / cleanPowers.length
        totalKwh = (avgP * hoursSpan) / 1000
      }

      const deviceId = deviceKey === '__sheet__' ? null : deviceKey

      // Upsert daily consumption
      const { error: upsertError } = await supabase
        .from('daily_consumption')
        .upsert({
          date: targetDate,
          device_id: deviceId,
          energy_start: energyStart,
          energy_end: energyEnd,
          total_kwh: Math.max(0, totalKwh),
          peak_power: Math.max(...cleanPowers),
          avg_power: cleanPowers.reduce((a, b) => a + b, 0) / cleanPowers.length,
          avg_voltage: cleanVoltages.reduce((a, b) => a + b, 0) / cleanVoltages.length,
          min_voltage: Math.min(...cleanVoltages),
          max_voltage: Math.max(...cleanVoltages),
          reading_count: cleanPowers.length,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: deviceId ? 'date,device_id' : undefined,
        })

      if (upsertError) {
        console.error('Upsert error:', upsertError)
        // Try insert with conflict handling via raw approach
        // Delete existing then insert
        await supabase
          .from('daily_consumption')
          .delete()
          .eq('date', targetDate)
          .is('device_id', deviceId)
        
        await supabase
          .from('daily_consumption')
          .insert({
            date: targetDate,
            device_id: deviceId,
            energy_start: energyStart,
            energy_end: energyEnd,
            total_kwh: Math.max(0, totalKwh),
            peak_power: Math.max(...cleanPowers),
            avg_power: cleanPowers.reduce((a, b) => a + b, 0) / cleanPowers.length,
            avg_voltage: cleanVoltages.reduce((a, b) => a + b, 0) / cleanVoltages.length,
            min_voltage: Math.min(...cleanVoltages),
            max_voltage: Math.max(...cleanVoltages),
            reading_count: cleanPowers.length,
          })
      }

      results.push({
        device_id: deviceId,
        date: targetDate,
        total_kwh: Math.max(0, totalKwh),
        readings_used: cleanPowers.length,
      })
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
