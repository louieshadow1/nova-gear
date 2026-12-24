/*
NOVA Basilisk X • Windows / WebHID port. MIT components and notices.

https://github.com/infinityInfinite/secbird/tree/e1fd01f810888f59b4972446c5b1a00b4652970b

MIT License

Copyright (c) 2026 infinityInfinite

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


Secretarybird contains no code or assets from Razer Inc.

crates/secbird-core/devices.json restates hardware facts (USB product ids, names,
device types, DPI limits, lighting zones, key-grid sizes, lighting command set)
documented by the OpenRazer project (https://github.com/openrazer/openrazer,
GPL-2.0), checkout 477f4d6 from 2026-10-05. The facts were extracted with
tools/restate_openrazer.py; no OpenRazer code is included or executed.

Razer, Synapse, Chroma and product names are trademarks of Razer Inc. Secretarybird
is an independent project and is not affiliated with or endorsed by Razer.


https://github.com/Riyoway/Razer-Onboard/tree/2615ab9e12120435cf92b5ad23d4a5a2908bfb8b

MIT License

Copyright (c) 2026 Razer Onboard contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
const bxSpec=Object.freeze({"pid":"0083","name":"Basilisk X HyperSpeed","kind":"mouse","txid":"FF","dpi":{"min":100,"max":16000,"step":50},"polling":"standard","wireless":true,"source":"openrazer","op":{"FIRMWARE":[0,1,2],"SERIAL":[0,2,22],"POLLING":[0,5,1],"DPI":[4,5,7],"DPI_STAGES":[4,6,38],"IDLE_TIME":[7,3,2],"BATTERY":[7,0,2],"BUTTON":[2,12,80],"BUTTON_IDS":[2,4,80],"ACTIVE_SLOT":[5,4,1]},"fn":{"OFF":0,"BUTTON":1,"KEY":2,"DPI":6,"MEDIA":10,"DOUBLE_CLICK":11},"rates":{"1000":1,"500":2,"125":8}})
