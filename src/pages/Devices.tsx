import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu, Plus, Trash2, Wifi, Usb, Copy, ChevronLeft, Code, Radio, RefreshCw } from 'lucide-react';
import { useDevices, Device } from '@/hooks/useDevices';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

const Devices = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { devices, isLoading, addDevice, removeDevice } = useDevices();
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceType, setNewDeviceType] = useState<'serial' | 'wifi'>('wifi');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [serialConnections, setSerialConnections] = useState<Map<string, { port: any; reader: ReadableStreamDefaultReader | null }>>(new Map());
  const [serialLogs, setSerialLogs] = useState<Map<string, string[]>>(new Map());

  const handleAddDevice = async () => {
    if (!newDeviceName.trim()) {
      toast.error('Enter a device name');
      return;
    }
    const device = await addDevice(newDeviceName.trim(), newDeviceType);
    if (device) {
      setNewDeviceName('');
      setDialogOpen(false);
      // Auto-connect serial devices immediately after adding
      if (newDeviceType === 'serial') {
        setTimeout(() => connectSerial(device), 500);
      } else {
        toast.success('Device added! Copy the Arduino code and flash it to your ESP32.');
      }
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  const connectSerial = useCallback(async (device: Device) => {
    if (!('serial' in navigator)) {
      toast.error('Web Serial API not supported. Use Chrome or Edge.');
      return;
    }

    try {
      const port = await (navigator as any).serial.requestPort();
      await port.open({ baudRate: 115200 });

      const decoder = new TextDecoderStream();
      const inputDone = port.readable.pipeTo(decoder.writable);
      const reader = decoder.readable.getReader();

      setSerialConnections(prev => new Map(prev).set(device.id, { port, reader }));
      toast.success(`Connected to ${device.name}`);

      // Read serial data
      const readLoop = async () => {
        let buffer = '';
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += value;

            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;

              setSerialLogs(prev => {
                const newMap = new Map(prev);
                const logs = newMap.get(device.id) || [];
                newMap.set(device.id, [...logs.slice(-49), trimmed]);
                return newMap;
              });

              // Try to parse JSON data and upload
              try {
                const data = JSON.parse(trimmed);
                if (data.voltage != null && data.current != null && data.power != null && data.energy != null) {
                  await supabase.functions.invoke('esp32-data-ingest', {
                    headers: { 'x-device-key': device.device_key },
                    body: data,
                  });
                }
              } catch {
                // Not JSON, just log it
              }
            }
          }
        } catch (err) {
          console.error('Serial read error:', err);
        }
      };

      readLoop();
    } catch (err: any) {
      if (err.name !== 'NotFoundError') {
        toast.error('Serial connection failed: ' + err.message);
      }
    }
  }, []);

  const disconnectSerial = async (deviceId: string) => {
    const conn = serialConnections.get(deviceId);
    if (conn) {
      try {
        conn.reader?.cancel();
        await conn.port.close();
      } catch {}
      setSerialConnections(prev => {
        const newMap = new Map(prev);
        newMap.delete(deviceId);
        return newMap;
      });
      toast.success('Disconnected');
    }
  };

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  const getArduinoCode = (device: Device) => `
#include <WiFi.h>
#include <HTTPClient.h>
#include <PZEM004Tv30.h>

// === WiFi Settings ===
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// === API Settings ===
const char* serverUrl = "${supabaseUrl}/functions/v1/esp32-data-ingest";
const char* deviceKey = "${device.device_key}";

// === PZEM Sensor ===
// PZEM on Serial2: RX=16, TX=17
PZEM004Tv30 pzem(Serial2, 16, 17);

void setup() {
  Serial.begin(115200);
  WiFi.begin(ssid, password);
  
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println(" Connected!");
  Serial.println(WiFi.localIP());
}

void loop() {
  float voltage = pzem.voltage();
  float current = pzem.current();
  float power = pzem.power();
  float energy = pzem.energy();

  if (isnan(voltage) || isnan(current) || isnan(power) || isnan(energy)) {
    Serial.println("Error reading sensor");
    delay(2000);
    return;
  }

  // Print to serial (for Serial Bridge mode)
  Serial.printf("{\\"voltage\\":%.2f,\\"current\\":%.3f,\\"power\\":%.2f,\\"energy\\":%.3f}\\n",
    voltage, current, power, energy);

  // Send via WiFi
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverUrl);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("x-device-key", deviceKey);
    
    String payload = "{\\"voltage\\":" + String(voltage, 2) +
                     ",\\"current\\":" + String(current, 3) +
                     ",\\"power\\":" + String(power, 2) +
                     ",\\"energy\\":" + String(energy, 3) + "}";
    
    int code = http.POST(payload);
    if (code > 0) {
      Serial.println("Sent OK: " + http.getString());
    } else {
      Serial.println("HTTP Error: " + String(code));
    }
    http.end();
  }

  delay(9000); // 9 second interval
}
`;

  const getSerialOnlyCode = (device: Device) => `
#include <PZEM004Tv30.h>

// PZEM on Serial2: RX=16, TX=17
PZEM004Tv30 pzem(Serial2, 16, 17);

void setup() {
  Serial.begin(115200);
  Serial.println("ESP32 Energy Meter - Serial Mode");
}

void loop() {
  float voltage = pzem.voltage();
  float current = pzem.current();
  float power = pzem.power();
  float energy = pzem.energy();

  if (!isnan(voltage) && !isnan(current) && !isnan(power) && !isnan(energy)) {
    // Output JSON for browser to read
    Serial.printf("{\\"voltage\\":%.2f,\\"current\\":%.3f,\\"power\\":%.2f,\\"energy\\":%.3f}\\n",
      voltage, current, power, energy);
  } else {
    Serial.println("{\\"error\\":\\"sensor_read_failed\\"}");
  }

  delay(9000);
}
`;

  return (
    <div className="min-h-screen bg-background">
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')} className="gap-1">
            <ChevronLeft className="w-4 h-4" />
            Dashboard
          </Button>
          <h1 className="text-lg font-semibold">Devices</h1>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1">
                <Plus className="w-4 h-4" /> Add Device
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New ESP32 Device</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div>
                  <Label>Device Name</Label>
                  <Input
                    placeholder="e.g. Living Room Meter"
                    value={newDeviceName}
                    onChange={e => setNewDeviceName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Connection Type</Label>
                  <Select value={newDeviceType} onValueChange={(v: 'serial' | 'wifi') => setNewDeviceType(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="wifi">WiFi (Standalone)</SelectItem>
                      <SelectItem value="serial">USB Serial (Bridge)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleAddDevice} className="w-full">Add Device</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">Loading devices...</div>
        ) : devices.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Cpu className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-medium mb-2">No Devices Yet</h3>
              <p className="text-muted-foreground mb-4">Add your first ESP32 device to start monitoring energy data.</p>
              <Button onClick={() => setDialogOpen(true)} className="gap-1">
                <Plus className="w-4 h-4" /> Add Device
              </Button>
            </CardContent>
          </Card>
        ) : (
          devices.map(device => (
            <Card key={device.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {device.connection_type === 'wifi' ? (
                      <Wifi className="w-5 h-5 text-primary" />
                    ) : (
                      <Usb className="w-5 h-5 text-primary" />
                    )}
                    <div>
                      <CardTitle className="text-base">{device.name}</CardTitle>
                      <CardDescription className="text-xs">
                        {device.connection_type === 'wifi' ? 'WiFi Standalone' : 'USB Serial Bridge'}
                        {device.last_seen_at && ` • Last seen: ${new Date(device.last_seen_at).toLocaleString()}`}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={device.status === 'online' || serialConnections.has(device.id) ? 'default' : 'secondary'}>
                      {serialConnections.has(device.id) ? 'Connected' : device.status}
                    </Badge>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeDevice(device.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue={device.connection_type === 'serial' ? 'serial' : 'setup'}>
                  <TabsList className="mb-4">
                    {device.connection_type === 'serial' && (
                      <TabsTrigger value="serial" className="gap-1">
                        <Usb className="w-3 h-3" /> Serial Connect
                      </TabsTrigger>
                    )}
                    <TabsTrigger value="setup" className="gap-1">
                      <Code className="w-3 h-3" /> Arduino Code
                    </TabsTrigger>
                    <TabsTrigger value="key" className="gap-1">
                      <Radio className="w-3 h-3" /> Device Key
                    </TabsTrigger>
                  </TabsList>

                  {device.connection_type === 'serial' && (
                    <TabsContent value="serial" className="space-y-3">
                      <div className="flex gap-2">
                        {serialConnections.has(device.id) ? (
                          <Button variant="destructive" size="sm" onClick={() => disconnectSerial(device.id)}>
                            Disconnect
                          </Button>
                        ) : (
                          <Button size="sm" onClick={() => connectSerial(device)}>
                            <Usb className="w-4 h-4 mr-1" /> Connect via USB
                          </Button>
                        )}
                      </div>
                      <div className="bg-muted rounded-lg p-3 font-mono text-xs max-h-48 overflow-y-auto">
                        {(serialLogs.get(device.id) || []).length === 0 ? (
                          <span className="text-muted-foreground">Waiting for serial data...</span>
                        ) : (
                          (serialLogs.get(device.id) || []).map((log, i) => (
                            <div key={i} className="text-foreground">{log}</div>
                          ))
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        ⚠️ Web Serial works in Chrome/Edge only. Flash the Serial-only Arduino code below.
                      </p>
                    </TabsContent>
                  )}

                  <TabsContent value="setup" className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Flash this code to your ESP32 using Arduino IDE or PlatformIO. Install the <code className="text-xs bg-muted px-1 rounded">PZEM004Tv30</code> library first.
                    </p>
                    <div className="relative">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute top-2 right-2 z-10"
                        onClick={() => copyToClipboard(
                          device.connection_type === 'serial' ? getSerialOnlyCode(device) : getArduinoCode(device)
                        )}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                      <pre className="bg-muted rounded-lg p-4 text-xs overflow-x-auto max-h-72">
                        <code>
                          {device.connection_type === 'serial'
                            ? getSerialOnlyCode(device)
                            : getArduinoCode(device)}
                        </code>
                      </pre>
                    </div>
                  </TabsContent>

                  <TabsContent value="key" className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      This is your device's unique API key. It's embedded in the Arduino code above.
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 bg-muted rounded px-3 py-2 text-sm font-mono break-all">
                        {device.device_key}
                      </code>
                      <Button variant="outline" size="icon" onClick={() => copyToClipboard(device.device_key)}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          ))
        )}
      </main>
    </div>
  );
};

export default Devices;
