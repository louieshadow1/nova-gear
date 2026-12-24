using System;
using System.Globalization;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Windows.Devices.Bluetooth;
using Windows.Devices.Bluetooth.GenericAttributeProfile;
using Windows.Devices.Enumeration;
using Windows.Foundation;
using Windows.Storage.Streams;

namespace Laoxue980 {
    internal static class Hardware {
        const uint PresentByEnumerator = 0x101;
        const string Online = "System.Devices.Aep.IsConnected";
        const string Address = "System.Devices.Aep.DeviceAddress";
        const string UsbRoot = @"USB\VID_320F&PID_5043\";
        static readonly Regex PeerId = new Regex(
            @"^BTHLEDevice\\\{00001812-0000-1000-8000-00805f9b34fb\}_Dev_VID&02093A_PID&2801_REV&0001_([0-9a-f]{12})\\",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        static readonly Regex Channel = new Regex(@"^Ble Keyboard-([123])$",
            RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

        [StructLayout(LayoutKind.Sequential)]
        struct PropertyKey { public Guid Format; public uint Id; }

        [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
        static extern int CM_Get_Device_ID_List_SizeW(out uint count, string filter, uint flags);
        [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
        static extern int CM_Get_Device_ID_ListW(string filter, [Out]char[] buffer, uint count, uint flags);
        [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
        static extern int CM_Locate_DevNodeW(out uint node, string id, uint flags);
        [DllImport("cfgmgr32.dll")]
        static extern int CM_Get_DevNode_Status(out uint status, out uint problem, uint node, uint flags);
        [DllImport("cfgmgr32.dll", CharSet = CharSet.Unicode)]
        static extern int CM_Get_DevNode_PropertyW(uint node, ref PropertyKey key,
            out uint type, byte[] value, ref uint count, uint flags);

        static string[] PresentIds(string enumerator) {
            const int BufferSmall = 0x1A;
            for (int attempt = 0; attempt < 3; attempt++) {
                uint count;
                if (CM_Get_Device_ID_List_SizeW(out count, enumerator, PresentByEnumerator) != 0 ||
                    count == 0 || count > 524288) break;
                var buffer = new char[count];
                int result = CM_Get_Device_ID_ListW(enumerator, buffer, count, PresentByEnumerator);
                if (result == 0) return new string(buffer).Split(new[]{'\0'}, StringSplitOptions.RemoveEmptyEntries);
                if (result != BufferSmall) break;
            }
            throw new InvalidOperationException("PnP unavailable");
        }

        static bool IsStarted(string id) {
            uint node, status, problem;
            return CM_Locate_DevNodeW(out node, id, 0) == 0 &&
                CM_Get_DevNode_Status(out status, out problem, node, 0) == 0 &&
                (status & 8) != 0 && problem == 0;
        }

        static int? WindowsLevel(ulong address) {
            var key = new PropertyKey { Format = new Guid("104ea319-6ee2-4701-bd47-8ddbf425bbe5"), Id = 2 };
            var prefix = @"BTHLE\DEV_" + address.ToString("X12", CultureInfo.InvariantCulture) + @"\";
            foreach (string id in PresentIds("BTHLE").Where(id => id.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))) {
                uint node, type, count = 1;
                var bytes = new byte[1];
                if (CM_Locate_DevNodeW(out node, id, 0) == 0 &&
                    CM_Get_DevNode_PropertyW(node, ref key, out type, bytes, ref count, 0) == 0 &&
                    type == 3 && count == 1 && bytes[0] <= 100) return bytes[0];
            }
            return null;
        }

        static async Task<T> Get<T>(IAsyncOperation<T> operation) {
            try {
                var elapsed = System.Diagnostics.Stopwatch.StartNew();
                while (operation.Status == AsyncStatus.Started && elapsed.ElapsedMilliseconds < 2600)
                    await Task.Delay(40).ConfigureAwait(false);
                if (operation.Status == AsyncStatus.Started) {
                    operation.Cancel();
                    throw new TimeoutException();
                }
                return operation.GetResults();
            } finally { operation.Close(); }
        }

        static async Task<int?> BatteryLevel(BluetoothLEDevice target) {
            var services = await Get(target.GetGattServicesForUuidAsync(GattServiceUuids.Battery, BluetoothCacheMode.Cached));
            try {
                if (services.Status != GattCommunicationStatus.Success || services.Services.Count != 1) return null;
                var result = await Get(services.Services[0].GetCharacteristicsForUuidAsync(
                    GattCharacteristicUuids.BatteryLevel, BluetoothCacheMode.Cached));
                if (result.Status != GattCommunicationStatus.Success || result.Characteristics.Count != 1) return null;
                var characteristic = result.Characteristics[0];
                if ((characteristic.CharacteristicProperties & GattCharacteristicProperties.Read) == 0 ||
                    target.ConnectionStatus != BluetoothConnectionStatus.Connected) return null;
                var reading = await Get(characteristic.ReadValueAsync(BluetoothCacheMode.Uncached));
                if (reading.Status != GattCommunicationStatus.Success || reading.Value == null ||
                    reading.Value.Length != 1 || target.ConnectionStatus != BluetoothConnectionStatus.Connected) return null;
                using (var reader = DataReader.FromBuffer(reading.Value)) {
                    int value = reader.ReadByte();
                    return value <= 100 ? (int?)value : null;
                }
            } finally {
                foreach (var service in services.Services) service.Dispose();
            }
        }

        static bool TryPeer(DeviceInformation device, out ulong address) {
            address = 0;
            object online, property;
            return Channel.IsMatch(device.Name ?? "") && device.Pairing.IsPaired &&
                device.Properties.TryGetValue(Online, out online) && true.Equals(online) &&
                device.Properties.TryGetValue(Address, out property) && property != null &&
                ulong.TryParse(property.ToString().Replace(":", "").Replace("-", ""),
                    NumberStyles.HexNumber, CultureInfo.InvariantCulture, out address);
        }

        internal static async Task<object> Status() {
            string usb = "not-present";
            try {
                var nodes = PresentIds("USB").Where(id => id.StartsWith(UsbRoot, StringComparison.OrdinalIgnoreCase)).ToArray();
                if (nodes.Length > 1) usb = "ambiguous";
                else if (nodes.Length == 1) usb = IsStarted(nodes[0]) ? "connected" : "not-ready";
            } catch (InvalidOperationException) { usb = "unavailable"; }
            string bluetooth = "not-connected", source = null;
            int? level = null;
            int? channel = null;
            try {
                var peers = PresentIds("BTHLEDevice").Select(id => PeerId.Match(id)).Where(m => m.Success)
                    .Select(m => ulong.Parse(m.Groups[1].Value, NumberStyles.HexNumber, CultureInfo.InvariantCulture))
                    .Distinct().ToArray();
                if (peers.Length != 0) {
                    string selector = BluetoothLEDevice.GetDeviceSelectorFromConnectionStatus(BluetoothConnectionStatus.Connected);
                    var nodes = await Get(DeviceInformation.FindAllAsync(selector, new[]{Online, Address},
                        DeviceInformationKind.AssociationEndpoint));
                    var matches = nodes.Where(d => {
                        ulong address;
                        return TryPeer(d, out address) && peers.Contains(address);
                    }).ToArray();
                    if (matches.Length > 1) bluetooth = "ambiguous";
                    if (matches.Length == 1) {
                        ulong address;
                        TryPeer(matches[0], out address);
                        channel = int.Parse(Channel.Match(matches[0].Name).Groups[1].Value);
                        bluetooth = "no-level";
                        BluetoothLEDevice device = null;
                        try { device = await Get(BluetoothLEDevice.FromIdAsync(matches[0].Id)); }
                        catch (Exception) { }
                        using (device) {
                            if (device != null && (device.ConnectionStatus != BluetoothConnectionStatus.Connected ||
                                device.BluetoothAddress != address)) {
                                bluetooth = "not-connected";
                            } else {
                                if (device != null) {
                                    try { level = await BatteryLevel(device); } catch (Exception) { }
                                }
                                if (level.HasValue) source = "gatt";
                                else {
                                    try { level = WindowsLevel(address); } catch (InvalidOperationException) { }
                                    if (level.HasValue) source = "windows-cache";
                                }
                                if (device != null && device.ConnectionStatus != BluetoothConnectionStatus.Connected)
                                    bluetooth = "not-connected";
                            }
                            if (bluetooth == "not-connected") {
                                level = null; source = null; channel = null;
                            } else if (level.HasValue) {
                                bluetooth = "connected";
                            }
                        }
                    }
                }
            } catch (Exception) {
                bluetooth = "unavailable";
                level = null; source = null; channel = null;
            }
            return new {schemaVersion = "laoxue980.status/1", usb, bluetooth, channel, level, source,
                checkedAt = DateTimeOffset.Now.ToString("o"), boardWrites = false};
        }
    }
}
