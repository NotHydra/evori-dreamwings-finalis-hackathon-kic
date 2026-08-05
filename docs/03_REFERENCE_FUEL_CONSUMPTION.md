# Reference: Unit Fuel Consumption (`Ref_fuel`)

> **Source:** sheet `Ref_fuel` of `01_FUEL_RATIO_CALCULATION.xlsx` (extracted 2026-08-05, deduplicated).
> **Companion document:** [`02_FUEL_RATIO_CALCULATION.md`](./02_FUEL_RATIO_CALCULATION.md) — the fuel-ratio model that consumes this table.

## How to read this table

- The raw sheet has **1,154 data rows** but only **524 distinct unit types** — it is full of duplicates. This file collapses each `TYPE` (the lookup key) into one row.
- All values are **liters of diesel per operating hour (L/hr)**.
- **`Avg (first)`** is the value on the *first* occurrence of the TYPE in the sheet — i.e. exactly what the workbook's `VLOOKUP(TYPE, Ref_fuel!B:E, 4)` formulas return. `Low`/`Mid`/`High` are from that same first row.
- **`Other Avg`** lists conflicting `Average` values found on duplicate rows of the same TYPE. **131 types have conflicts**; for those, the first-match value is arbitrary, not authoritative — flagged with ⚠️. When using this data, prefer resolving conflicts against actual telemetry rather than trusting first-match.
- `MERK` = brand/engine label (Indonesian: *merek*). Where duplicates carry different MERKs, all are listed (`;`-separated, deduplicated).
- `Activity` is the sheet's own classification (LOADING / HAULING / SUPPORT); it is inconsistently filled and sometimes contradicts the unit's real role — treat it as a hint only.

## Full deduplicated table

| # | TYPE (lookup key) | MERK | Activity | Avg (first) | Low | Mid | High | Other Avg | Rows |
|---:|---|---|---|---:|---:|---:|---:|---|---:|
| 1 | ` FM440,33T` | VOLVO | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 2 | `14H` | Caterpillar; CAT | SUPPORT | 50 | 37 | 50 | 63 | ⚠️ 25 | 3 |
| 3 | `14M` | Caterpillar; CAT | SUPPORT | 16 | 11 | 16 | 23 | ⚠️ 25 | 3 |
| 4 | `16H` | Caterpillar; CAT | SUPPORT | 31 | 23 | 31 | 40 | — | 3 |
| 5 | `16M` | Caterpillar; CAT | SUPPORT | 16 | 11 | 16 | 23 | ⚠️ 31 | 3 |
| 6 | `1X PUMP, SLURRY, ELECTRIC, REL, DRAGFLOW 1204B` | DRAGFLOW 1204B | SUPPORT | 64 | 51 | 64 | 77 | — | 1 |
| 7 | `260 TI` | HINO | SUPPORT | 15 | 12 | 15 | 18 | — | 1 |
| 8 | `340D2L` | Caterpillar; CAT | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 20 | 3 |
| 9 | `405FL4` | PANASONIC | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 10 | `773E` | Caterpillar | HAULING | 65 | 45 | 65 | 88 | — | 1 |
| 11 | `777D` | Caterpillar | HAULING | 65 | 45 | 65 | 88 | — | 1 |
| 12 | `777E` | Caterpillar | HAULING | 65 | 45 | 65 | 88 | — | 1 |
| 13 | `830SERIES` | HYDROVANE | SUPPORT | 8 | 5 | 8 | 10 | — | 1 |
| 14 | `830SERIESOFF` | MILLER | SUPPORT | 10 | 4 | 10 | 12 | — | 1 |
| 15 | `ACTROSS 3939` | MERCEDES BENZ | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 16 | `ACTROSS 4843` | MERCEDES BENZ | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 17 | `Air Compressor` | KAESER; ING - RAND; HYDROVANE; FUSHENG; ATLAS COPCO | SUPPORT | 12 | 10 | 12 | 14 | — | 15 |
| 18 | `All New Triton GLS 4X4` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 19 | `All New Triton HDX 4X4` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 20 | `ALT3500M-EL` | Coates Service | SUPPORT | 2 | 1 | 2 | 2 | — | 1 |
| 21 | `AM-LTM-4000KS` | ALLMAKES | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 22 | `ANFO Truck` | KOMATSU | SUPPORT | 11 | 9 | 11 | 13 | — | 1 |
| 23 | `Arocs 4040K` | Mercy | HAULING | 24 | 18 | 24 | 32 | — | 1 |
| 24 | `AROCS 4042` | MERCEDES BENZ | HAULING | 24 | 18 | 24 | 32 | — | 1 |
| 25 | `Arocs 4042K` | Mercy | HAULING | 24 | 18 | 24 | 32 | — | 1 |
| 26 | `AROCS 4845` | MERCEDES BENZ | HAULING | 24 | 18 | 24 | 32 | — | 1 |
| 27 | `Arocs 4845K` | Mercy | HAULING | 24 | 18 | 24 | 32 | — | 1 |
| 28 | `ATF110G-5` | TADANO | — | 30 | 18 | 42 | 50 | — | 1 |
| 29 | `ATF50G-3` | Tadano | SUPPORT | 40 | 32 | 40 | 48 | ⚠️ 18 | 3 |
| 30 | `BF-C110S` | BERCA POWER | SUPPORT | 14 | 11 | 14 | 17 | — | 2 |
| 31 | `BIG BLUE 500 X` | MILLER | SUPPORT | 4 | 3 | 4 | 4 | — | 3 |
| 32 | `BIG BLUE AIR` | MILLER | SUPPORT | 12 | 10 | 12 | 14 | — | 1 |
| 33 | `BIG BUS MERCEDES BENZ, CAPACITY 59 SEAT 4X2 (B.01)` | BUS; MERCEDES | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 34 | `BIG BUS MERCEDES BENZ, CAPACITY 59 SEAT 4X2 (B.02)` | BUS; MERCEDES | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 35 | `BIGBLUE500X` | MILLER | SUPPORT | 10 | 4 | 10 | 12 | — | 1 |
| 36 | `Bulldozer- Bulldozer - D85ESS` | KOMATSU | SUPPORT | 24 | 14 | 24 | 34 | ⚠️ 30 | 2 |
| 37 | `BW211D-40` | Bomag | SUPPORT | 12 | 10 | 12 | 14 | — | 1 |
| 38 | `C125B` | Crusher | SUPPORT | 35 | 28 | 35 | 42 | — | 2 |
| 39 | `CAT-3306` | Caterpillar | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 13 | 2 |
| 40 | `CAT14M3` | CATTERPILAR; CAT | SUPPORT | 16 | 11 | 16 | 23 | ⚠️ 25 | 3 |
| 41 | `COLT Diesel FE 84G BC MT` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 42 | `Colt Diesel FE-74 HDV` | MITSUBISHI | SUPPORT | 15 | 12 | 15 | 18 | — | 1 |
| 43 | `COLT DIESEL FE71L BC NC (4X2) M/T` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 44 | `COLT DIESEL PS110` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 45 | `Compactor` | Bomag212 | SUPPORT | 12 | 9 | 12 | 15 | — | 1 |
| 46 | `COMPACTOR, KOMATSU, BW211D-40 9` | BW211D-40 9 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 47 | `COMPRESSOR, ATLAS COPCO, GA 30FF-10` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 48 | `COMPRESSOR, ATLAS COPCO, XAS 300 DD7` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 49 | `COMPRESSOR, ATLAS COPCO, XAS 300 KD7` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 50 | `COMPRESSOR, ATLAS COPCO, XAS 47 DD` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 51 | `COMPRESSOR, ATLAS COPCO, XAS 90 DD` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 52 | `COMPRESSOR, ATLAS COPCP, XAS 300 DD7` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 53 | `COMPRESSOR, DIESEL, KAESER, M100, 180CFM, 10 BAR` | KAESER | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 5 |
| 54 | `COMPRESSOR, DSL, ATLAS COPCO, XAS137KD7` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 55 | `COMPRESSOR, DSL, ATLAS COPCO, XAS300DD7` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 56 | `COMPRESSOR, DSL, ATLAS COPCO, XAS48KD` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 57 | `COMPRESSOR, DSL, ATLAS COPCO, XAS90DD7` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 58 | `COMPRESSOR, DSL, KAESER, M100` | KAESER | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 59 | `COMPRESSOR, DSL,KAESER, M31` | KAESER | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 60 | `COMPRESSOR, ELC, KAESER, BSD75T/10` | KAESER | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 61 | `COMPRESSOR, ELECTRIC,KAESER, BSD75T/10, 175FCM` | KAESER | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 62 | `COMPRESSOR, KAESER, M31, PORTABLE` | KAESER | SUPPORT | 5 | 4 | 5 | 6 | ⚠️ 13 | 3 |
| 63 | `Crane Truck` | VOLVO; SCANIA | SUPPORT | 24 | 18 | 24 | 30 | — | 2 |
| 64 | `CRANE TRUCK, MERCEDES-BENZ, AXOR MB2528CX-E4` | AXOR MB2528CX-E4 | SUPPORT | 30 | 24 | 30 | 36 | — | 1 |
| 65 | `CRANE, ROUGH TERRAIN,  KATO, SR700L, 70T` | SR700L | SUPPORT | 35 | 28 | 35 | 42 | — | 1 |
| 66 | `CRANE, WHEEL, LIEBHERR, LTM 1055-3.2 55T` | LTM 1055-3.2 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 67 | `CWB45 LDN-EBS` | Nissan | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 68 | `CWB450LDN / ST` | NISSAN | SUPPORT | 1 | 1 | 1 | 1 | — | 4 |
| 69 | `CWB45A` | NISSAN | SUPPORT | 16 | 13 | 16 | 20 | ⚠️ 17 | 3 |
| 70 | `CWB45ALDN / ST` | NISSAN | SUPPORT | 1 | 1 | 1 | 1 | — | 4 |
| 71 | `CWB520LDN / ST` | NISSAN | SUPPORT | 1 | 1 | 1 | 1 | — | 4 |
| 72 | `D 2011 L 04 I` | MILLER | SUPPORT | 10 | 8 | 10 | 12 | — | 3 |
| 73 | `D 85 E-SS DZ` | KOMATSU | SUPPORT | 27 | 18 | 27 | 37 | ⚠️ 30 | 3 |
| 74 | `D-100` | Daewoo | SUPPORT | 50 | 40 | 50 | 60 | — | 2 |
| 75 | `D-MAX` | ISUZU | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 76 | `D10R` | Caterpillar; CAT | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 70 | 3 |
| 77 | `D155A-6` | KOMATSU; Komatsu | SUPPORT | 34 | 23 | 34 | 46 | ⚠️ 33 | 6 |
| 78 | `D155A-6R` | KOMATSU | HAULING; SUPPORT; Support | 29 | 17 | 29 | 40 | — | 3 |
| 79 | `D155A6A` | KOMATSU | SUPPORT | 29 | 17 | 29 | 40 | ⚠️ 33 | 3 |
| 80 | `D155A6R` | KOMATSU | HAULING; SUPPORT; Support | 29 | 17 | 29 | 40 | — | 3 |
| 81 | `D160S-5` | Doosan | SUPPORT | 50 | 40 | 50 | 60 | — | 3 |
| 82 | `D245X` | Drilling Machine Komatsu | SUPPORT | 36 | 29 | 36 | 44 | — | 1 |
| 83 | `D375A-6R` | KOMATSU | HAULING; SUPPORT; Support | 64 | 47 | 64 | 80 | ⚠️ 67 | 3 |
| 84 | `D375A6R` | KOMATSU | SUPPORT | 67 | 47 | 67 | 80 | — | 1 |
| 85 | `D50KS` | Drilling Machine Komatsu | SUPPORT | 18 | 14 | 18 | 21 | — | 1 |
| 86 | `D6R2 XL` | Caterpillar; CAT | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 24 | 3 |
| 87 | `D7G2` | Caterpillar; CAT | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 33 | 3 |
| 88 | `D85ESS-2` | Komatsu | SUPPORT | 27 | 18 | 27 | 37 | ⚠️ 30 | 3 |
| 89 | `D85ESS-BMC` | Komatsu | SUPPORT | 30 | 18 | 30 | 37 | — | 1 |
| 90 | `D85ESS-EBS` | Komatsu | SUPPORT | 30 | 18 | 30 | 37 | — | 1 |
| 91 | `D85ESS-PJPN` | Komatsu | SUPPORT | 30 | 18 | 30 | 37 | — | 1 |
| 92 | `D85ESS-REP` | Komatsu | SUPPORT | 30 | 18 | 30 | 37 | — | 1 |
| 93 | `D9R` | Caterpillar; CAT | SUPPORT | 65 | 52 | 65 | 78 | ⚠️ 48 | 3 |
| 94 | `DAEWO` | DAEWO | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 95 | `DAEWOO` | DAEWOO | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 96 | `Dewatering Pump` | WARMAN | SUPPORT | 8 | 5 | 8 | 10 | ⚠️ 13 | 2 |
| 97 | `DOOSAN` | DOOSAN | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 98 | `DOZER, KOMATSU, D155A-6` | D155A-6; KOMATSU | SUPPORT | 30 | 16 | 30 | 40 | ⚠️ 33 | 3 |
| 99 | `DOZER, KOMATSU, D85ESS-2` | D85ESS-2; KOMATSU | SUPPORT | 24 | 14 | 24 | 34 | ⚠️ 30 | 3 |
| 100 | `DOZER, LIU GONG, CLGLD36D` | CLGLD36D; LIU GONG | SUPPORT | 40 | 32 | 40 | 48 | — | 3 |
| 101 | `DOZER, TRACK, CAT, D8R` | D8R; CAT | SUPPORT | 45 | 36 | 45 | 54 | — | 3 |
| 102 | `DOZER, TRACK, CAT, D9T` | D9T; CAT | SUPPORT | 53 | 42 | 53 | 63 | ⚠️ 48 | 3 |
| 103 | `DOZER, TRACK, CATERPILLAR, D8R, RIPPER` | D8R; CAT | SUPPORT | 45 | 36 | 45 | 54 | — | 3 |
| 104 | `DOZER, TRACK, CATERPILLAR, D9T, RIPPER` | D9T; CAT | SUPPORT | 53 | 42 | 53 | 63 | ⚠️ 48 | 3 |
| 105 | `DRAGFLOW HY300` | DRAGFLOW | SUPPORT | 40 | 32 | 40 | 48 | — | 1 |
| 106 | `DRAGFLOW HY85/160B` | DRAGFLOW | SUPPORT | 40 | 32 | 40 | 48 | — | 1 |
| 107 | `DREDGER 10/8` | BIGPUMP | SUPPORT | 75 | 50 | 75 | 110 | — | 2 |
| 108 | `DREDGER 12/10` | MULTIFLO; WARMAN | SUPPORT | 75 | 50 | 75 | 110 | — | 4 |
| 109 | `DRHY85/160B` | MULTIFLO | SUPPORT | 45 | 28 | 45 | 68 | — | 3 |
| 110 | `DRILLING MACHINE, EPIROC, DM30 II LP` | DM30 II LP | SUPPORT | 100 | 80 | 100 | 120 | — | 1 |
| 111 | `DRILLING MACHINE, FRD, HCR1200-EDII` | HCR1200-EDII | SUPPORT | 100 | 80 | 100 | 120 | — | 1 |
| 112 | `DRILLING, CRAWLER, CATERPILLAR, MD6290` | MD6290 | SUPPORT | 110 | 88 | 110 | 132 | — | 1 |
| 113 | `DRILLING, ROTARY, EPIROC, DM30 XC` | DM30XC | SUPPORT | 78 | 62 | 78 | 93 | — | 1 |
| 114 | `DRILLING, ROTARY, SANDVIK, D245S, 9M` | D245S | SUPPORT | 100 | 80 | 100 | 120 | — | 1 |
| 115 | `Dump Truck 10 Roda - Mercedes-benz - AROCS 4040K` | MERCEDES-BENZ; VOLVO  | HAULING | 24 | 18 | 24 | 32 | — | 3 |
| 116 | `Dump Truck 10 Roda - Volvo - FMX-400 6x4` | VOLVO  | HAULING | 26 | 21 | 26 | 31 | — | 2 |
| 117 | `Dump Truck 12 Roda - Volvo - FMX440` | VOLVO | HAULING | 17 | 12 | 17 | 20 | ⚠️ 33 | 3 |
| 118 | `DX300LCA` | DOOSAN | LOADING | 17 | 14 | 17 | 20 | — | 1 |
| 119 | `DX500LCA` | DOOSAN | LOADING | 30 | 24 | 30 | 36 | ⚠️ 28 | 2 |
| 120 | `DX520LCA` | DOOSAN | LOADING | 30 | 24 | 30 | 36 | ⚠️ 28 | 2 |
| 121 | `DX520LCA-K` | DOOSAN | LOADING | 30 | 24 | 30 | 36 | — | 1 |
| 122 | `DZ85-SS` | KOMATSU | SUPPORT | 21 | 13 | 21 | 29 | ⚠️ 25 | 3 |
| 123 | `EC210D` | VOLVO | SUPPORT | 10 | 6 | 12 | 14 | — | 1 |
| 124 | `ELF NQR` | ISUZU | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 125 | `EWP420` | WARMAN; MULTIFLO | SUPPORT | 40 | 23 | 40 | 63 | ⚠️ 13 | 3 |
| 126 | `EX1200-6C` | HITACHI | LOADING | 70 | 56 | 70 | 84 | — | 1 |
| 127 | `EX12006` | KOMATSU | LOADING | 65 | 50 | 65 | 80 | — | 1 |
| 128 | `EX1900-6` | HITACHI | LOADING | 100 | 80 | 100 | 119 | — | 1 |
| 129 | `EX2500-5` | HITACHI | LOADING | 125 | 100 | 125 | 150 | — | 1 |
| 130 | `EX2500-6` | HITACHI | LOADING | 125 | 100 | 125 | 150 | — | 1 |
| 131 | `EX2600` | HITACHI | LOADING | 187 | 145 | 187 | 230 | — | 1 |
| 132 | `EX2600-6` | HITACHI | LOADING | 187 | 145 | 187 | 230 | — | 1 |
| 133 | `EXCAVATOR,  HITACHI, ZX470LC-5G, 40T` | HITACHI | LOADING | 32 | 26 | 32 | 38 | ⚠️ 35 | 2 |
| 134 | `EXCAVATOR,  HITACHI, ZX490LC-7G` | HITACHI | LOADING | 32 | 26 | 32 | 38 | ⚠️ 35 | 2 |
| 135 | `EXCAVATOR,  SANY, SY365, 30T` | SANY | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 136 | `EXCAVATOR,  SANY, SY365, 36T` | SANY | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 137 | `EXCAVATOR,  SANY, SY500, 50T` | SANY | LOADING | 32 | 26 | 32 | 38 | ⚠️ 30 | 2 |
| 138 | `EXCAVATOR, BACKHOE, HITACHI, EX2500-6` | EX2500 | LOADING | 125 | 100 | 125 | 150 | — | 1 |
| 139 | `EXCAVATOR, BACKHOE, HITACHI, ZX350H-7G,` | HITACHI | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 140 | `EXCAVATOR, BACKHOE, KOMATSU, PC2000-8` | PC2000 | LOADING | 100 | 84 | 100 | 147 | — | 1 |
| 141 | `EXCAVATOR, HITACHI, EX2600-6` | EX2600 | LOADING | 187 | 145 | 187 | 230 | — | 1 |
| 142 | `EXCAVATOR, HITACHI, EX2600-7` | EX2600 | LOADING | 187 | 145 | 187 | 230 | — | 1 |
| 143 | `EXCAVATOR, HITACHI, ZX350H-5G, 30T` | HITACHI | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 144 | `EXCAVATOR, HITACHI, ZX350H-5G, 30T (77EX0112)` | HITACHI | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 145 | `EXCAVATOR, HITACHI, ZX350H-5G, 30T (77EX0113)` | HITACHI | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 146 | `EXCAVATOR, HITACHI, ZX350H-5G, 30T (77EX0114)` | HITACHI | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 147 | `EXCAVATOR, HITACHI, ZX350H-5G, 30T (77EX0115)` | HITACHI | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 148 | `EXCAVATOR, HITACHI, ZX350H-5G, 30T (77EX0116)` | HITACHI | SUPPORT | 25 | 20 | 25 | 30 | — | 2 |
| 149 | `EXCAVATOR, HITACHI, ZX470LC-5G` | HITACHI | LOADING | 32 | 26 | 32 | 38 | ⚠️ 35 | 3 |
| 150 | `EXCAVATOR, HITACHI, ZX470LC-5G, 40T` | HITACHI | LOADING | 35 | 28 | 35 | 42 | — | 1 |
| 151 | `EXCAVATOR, HYUNDAI, HX500L, 50T (77EX0121)` | HYUNDAI | LOADING | 32 | 26 | 32 | 38 | ⚠️ 30 | 2 |
| 152 | `EXCAVATOR, HYUNDAI, HX500L, 50T (77EX0122)` | HYUNDAI | LOADING | 32 | 26 | 32 | 38 | ⚠️ 30 | 2 |
| 153 | `EXCAVATOR, KOMATSU, PC2000-8` | PC2000 | LOADING | 100 | 84 | 100 | 147 | — | 1 |
| 154 | `EXCAVATOR, LIEBHERR, R9350` | R9350 | LOADING | 242 | 194 | 242 | 291 | — | 1 |
| 155 | `EXCAVATOR, SANY, SY500H 40T CLASS` | SANY | LOADING | 32 | 26 | 32 | 38 | ⚠️ 25 | 2 |
| 156 | `EXCAVATOR,HYUNDAI, HX500L,50T (77EX0123)` | HYUNDAI | LOADING | 32 | 26 | 32 | 38 | ⚠️ 30 | 2 |
| 157 | `EXCAVATOR,HYUNDAI, HX500L,50T (77EX0124)` | HYUNDAI | LOADING | 32 | 26 | 32 | 38 | ⚠️ 30 | 2 |
| 158 | `Excavator-Doosan-DX300LCA` | DOOSAN | SUPPORT | 10 | 9 | 10 | 12 | — | 2 |
| 159 | `Excavator-Hitachi-ZX470LC-5G` | HITACHI | LOADING | 27 | 17 | 27 | 34 | — | 1 |
| 160 | `Excavator-Volvo-EC210D` | VOLVO | LOADING; SUPPORT | 15 | 12 | 15 | 18 | ⚠️ 12 | 2 |
| 161 | `FCR34L 285PS FT` | ISUZU FVZ 285 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 162 | `FCR34L 285PS WT` | ISUZU FVZ 285 | SUPPORT | 10 | 8 | 10 | 12 | — | 2 |
| 163 | `FD30C` | Forklift | SUPPORT | 4 | 3 | 4 | 4 | — | 3 |
| 164 | `FD30T` | Forklift | SUPPORT | 4 | 3 | 4 | 4 | — | 3 |
| 165 | `FD506` | KOMATSU | SUPPORT | 15 | 9 | 15 | 18 | — | 1 |
| 166 | `FD50T-8` | Forklift | SUPPORT | 6 | 5 | 6 | 7 | — | 3 |
| 167 | `FE 84 BC` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 168 | `FE 84G BC` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 169 | `FE74 HD ` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 170 | `FH16-550HP` | Volvo | SUPPORT | 25 | 20 | 25 | 30 | — | 1 |
| 171 | `FM370CT` | VOLVO | — | 40 | 32 | 40 | 48 | — | 1 |
| 172 | `FM440,33T` | VOLVO | HAULING | 35 | 30 | 33 | 40 | — | 1 |
| 173 | `FM440,34T` | VOLVO | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 174 | `FM440,35T` | VOLVO | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 175 | `FM440,36T` | VOLVO | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 176 | `FM440,37T` | VOLVO | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 177 | `FM440,42T` | VOLVO | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 178 | `FM440LT` | VOLVO | — | 44 | 35 | 44 | 53 | — | 1 |
| 179 | `FM8JNKD-MGJ MT` | HINO | SUPPORT | 15 | 12 | 15 | 18 | — | 3 |
| 180 | `FM9CT` | VOLVO | SUPPORT | 24 | 18 | 27 | 32 | — | 3 |
| 181 | `FM9FT` | VOLVO | — | 24 | 18 | 27 | 32 | — | 1 |
| 182 | `FM9LO` | VOLVO | SUPPORT | 24 | 18 | 27 | 32 | — | 3 |
| 183 | `FMX 440 66R / (ST)` | Volvo | SUPPORT | 25 | 20 | 25 | 30 | — | 3 |
| 184 | `FMX370` | VOLVO | SUPPORT | 40 | 32 | 40 | 48 | ⚠️ 38 | 3 |
| 185 | `FMX440` | VOLVO; Volvo | HAULING; SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 35, 42, 44 | 6 |
| 186 | `FMX440AM` | VOLVO | SUPPORT | 44 | 35 | 44 | 53 | — | 3 |
| 187 | `FMX440CT` | Volvo | SUPPORT | 44 | 35 | 44 | 53 | ⚠️ 42 | 3 |
| 188 | `FMX440FT` | VOLVO | — | 44 | 35 | 44 | 53 | — | 1 |
| 189 | `FMX440WT` | Volvo | SUPPORT | 23 | 12 | 23 | 28 | — | 2 |
| 190 | `Forklift` | MANITOU; KOMATSU | SUPPORT | 9 | 7 | 9 | 11 | — | 6 |
| 191 | `FORKLIFT KOMATSU FB30-12` | FB 30- - 12 | SUPPORT | 125 | 100 | 125 | 150 | ⚠️ 4 | 3 |
| 192 | `FORTUNER 2.4 VRZ 4X2 AT (GUN165R-SDTMHD)` | TOYOTA | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 193 | `Fuel Skid 20KL` | RCU | — | 1 | 1 | 1 | 1 | — | 1 |
| 194 | `Fuel Skid 35KL` | RCU | — | 1 | 1 | 1 | 1 | — | 1 |
| 195 | `Fuel Skid 40KL` | RCU | — | 1 | 1 | 1 | 1 | — | 1 |
| 196 | `Fuel Tank 1000L` | RCU | — | 1 | 1 | 1 | 1 | — | 1 |
| 197 | `Fuel Truck` | VOLVO; SCANIA | SUPPORT | 24 | 18 | 24 | 30 | ⚠️ 25 | 2 |
| 198 | `FUEL TRUCK, MERCEDES-BENZ, ACTROS MB3939K` | ACTROS MB3939K | SUPPORT | 15 | 12 | 15 | 18 | — | 1 |
| 199 | `FUEL TRUCK, MERCEDES-BENZ, AXOR 2528CH 6X4` | AXOR 2528CH 6X4 | SUPPORT | 24 | 19 | 24 | 29 | — | 1 |
| 200 | `FUEL TRUCK, MERCEDES-BENZ, MB2528CH-FT` | MB2528CH-FT | SUPPORT | 30 | 24 | 30 | 36 | — | 1 |
| 201 | `FVR 245` | ISUZU | SUPPORT | 18 | 14 | 18 | 22 | — | 1 |
| 202 | `FVR 285` | ISUZU | SUPPORT | 18 | 14 | 18 | 22 | — | 2 |
| 203 | `FVZ` | ISUZU | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 204 | `FVZ34N-BMC` | Nissan | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 205 | `FVZ34NHP61011L2S` | ISUZU | SUPPORT | 1 | 1 | 1 | 1 | ⚠️ 9 | 3 |
| 206 | `G15-22P FM` | ATLAS COPCO | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 13 | 5 |
| 207 | `G15P A 10 FM` | ATLAS COPCO | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 13 | 5 |
| 208 | `GA18FF-10FM` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | — | 2 |
| 209 | `GA22` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 210 | `GA22 ` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 211 | `GD 535` | Komatsu | SUPPORT | 11 | 8 | 11 | 17 | ⚠️ 14 | 3 |
| 212 | `GD535-5 MG` | KOMATSU | SUPPORT | 11 | 8 | 11 | 17 | ⚠️ 14 | 3 |
| 213 | `GD825A-2` | KOMATSU | SUPPORT | 27 | 18 | 27 | 35 | ⚠️ 29, 31 | 6 |
| 214 | `GD825A2` | KOMATSU | SUPPORT | 29 | 18 | 29 | 35 | — | 1 |
| 215 | `Genset` | PATRIA | SUPPORT | 2 | 2 | 2 | 3 | — | 1 |
| 216 | `GENSET, CAT, DE110, PRIME, 100KVA` | DE110 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 217 | `GENSET, CAT, DE220, PRIME, SILENT, 200Kva` | DE220E0 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 218 | `GENSET, CUMMINS, C38D5, 35 KVA` | C38D5 | SUPPORT | 2 | 2 | 2 | 3 | — | 1 |
| 219 | `GENSET, ELEMAX, SH11D-R, 8KVA` | SH11D-R | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 220 | `GENSET, HARTECH, HT100P, 100KVA` | PL100P - 100 Kva | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 221 | `GENSET, HARTECH, HT10Y` | HT10Y; HT 10 Y | SUPPORT | 2 | 2 | 2 | 3 | — | 2 |
| 222 | `GENSET, HARTECH, HT13.5P, 13.5KVA` | HT 13.5P | SUPPORT | 2 | 2 | 2 | 3 | — | 1 |
| 223 | `GENSET, HARTECH, HT20Y` | HT20Y | SUPPORT | 2 | 2 | 2 | 3 | — | 1 |
| 224 | `GENSET, HARTECH, HT35 Y` | HT60 | SUPPORT | 2 | 2 | 2 | 3 | — | 1 |
| 225 | `GENSET, HARTECH, HT45P` | HT45P | SUPPORT | 2 | 2 | 2 | 3 | — | 1 |
| 226 | `GENSET, HARTECH, HT60P, 60KVA` | HT60P | SUPPORT | 2 | 2 | 2 | 3 | — | 1 |
| 227 | `GENSET, KOMATSU, EGS300-6, PRIME, SILENT, 275KVA` | EGS300-6 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 228 | `GENSET, KOMATSU, EGS380-6` | EGS380-6 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 229 | `GENSET, KOMATSU, EGS380-6, 350KVA` | EGS380-6, 350kVA; EGS380-6 | SUPPORT | 10 | 8 | 10 | 12 | — | 2 |
| 230 | `GENSET, KOMATSU, EGS380-6, PRIME, SILENT, 350KVA` | EGS 380-6 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 231 | `GENSET, KOMATSU, EGS380-6,350KVA` | EGS380-6 | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 232 | `GENSET, YANMAR, R-YM13SZ` | R-YM13SZ | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 233 | `GENSET, YANMAR,GDP60YS, 60KVA` | GDP60YS | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 234 | `GENSET, YANMAR,R-YM13SZ, 13KVA` | R-YM13SZ | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 235 | `GRADER, CAT, 14, 16FT` | 14M; CAT | SUPPORT | 27 | 21 | 27 | 32 | ⚠️ 25 | 3 |
| 236 | `GRADER, CAT, 14M3` | 14M; CAT | SUPPORT | 27 | 21 | 27 | 32 | ⚠️ 25 | 3 |
| 237 | `GRADER, CATERPILLAR, 14M3` | 14M; CAT | SUPPORT | 16 | 11 | 16 | 23 | ⚠️ 25 | 3 |
| 238 | `GRADER, CATERPILLAR, 160K` | 160K; CAT | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 31 | 3 |
| 239 | `GRADER, KOMATSU, GD705A-5` | GD705A-5 | SUPPORT | 19 | 14 | 19 | 31 | ⚠️ 26 | 3 |
| 240 | `GRADER, LIU GONG, CLG4140D` | CLG4140D; LIU GONG | SUPPORT | 20 | 16 | 20 | 24 | — | 3 |
| 241 | `GRADER, LIU GONG, CLG4260D-R` | CLG4260D-R; LIU GONG | SUPPORT | 20 | 16 | 20 | 24 | — | 3 |
| 242 | `HD125 CANTER` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 243 | `HD4657RPM` | KOMATSU | HAULING | 47 | 33 | 47 | 66 | — | 1 |
| 244 | `HD785-7` | KOMATSU | HAULING | 77 | 58 | 77 | 93 | — | 1 |
| 245 | `HD7857` | KOMATSU | HAULING | 77 | 58 | 77 | 93 | — | 1 |
| 246 | `HD7857FLEXY` | KOMATSU | HAULING | 77 | 58 | 77 | 93 | — | 1 |
| 247 | `HD7857MUD` | KOMATSU | HAULING | 77 | 58 | 77 | 93 | — | 1 |
| 248 | `HD7857WT` | KOMATSU | HAULING; SUPPORT | 77 | 58 | 77 | 93 | ⚠️ 68 | 3 |
| 249 | `HD7858` | KOMATSU | HAULING | 77 | 58 | 77 | 93 | — | 1 |
| 250 | `HH150` | Sykes | SUPPORT | 20 | 15 | 20 | 25 | ⚠️ 40 | 3 |
| 251 | `Hi-Pressure Pump` | MILLER | SUPPORT | 39 | 27 | 39 | 50 | ⚠️ 40 | 5 |
| 252 | `Hino` | Hino FM360; Hino FM260JD | SUPPORT | 15 | 12 | 15 | 18 | — | 4 |
| 253 | `HT 150 P` | HARTECH | SUPPORT | 31 | 25 | 31 | 37 | — | 1 |
| 254 | `HT 80 P` | HARTECH | SUPPORT | 20 | 16 | 20 | 24 | — | 1 |
| 255 | `HTA80A` | FUSHENG | SUPPORT | 12 | 10 | 12 | 14 | — | 1 |
| 256 | `HYUNDAI` | HYUNDAI | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 257 | `Hyundai` | HYUNDAI | SUPPORT | 10 | 8 | 10 | 12 | — | 2 |
| 258 | `IngersollRand` | Perkins | SUPPORT | 2 | 1 | 2 | 2 | — | 1 |
| 259 | `Innova G DIESEL` | TOYOTA | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 260 | `IRSS-T30` | ING - RAND | SUPPORT | 12 | 5 | 12 | 14 | — | 1 |
| 261 | `J320` | Genset | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 262 | `JCB540-170` | JCB | — | 12 | 6 | 12 | 14 | — | 2 |
| 263 | `JCB5AF-540-1` | Telehandler | SUPPORT | 12 | 10 | 12 | 14 | — | 3 |
| 264 | `K6D6F (CT)` | Daewoo | SUPPORT | 50 | 40 | 50 | 60 | — | 1 |
| 265 | `KG15WS` | KIRLOSKAR | SUPPORT | 2 | 1 | 2 | 2 | — | 2 |
| 266 | `KIA` | KIA | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 267 | `KIJANG` | INOVA | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 268 | `KIJANG INNOVA2.4V AT` | TOYOTA | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 269 | `KJT130` | Genset | SUPPORT | 22 | 18 | 22 | 26 | — | 1 |
| 270 | `KSB LCC-H150` | VOLVO TAD1343VE; SCANIA DC1641A; SCANIA DC1640A; SCANIA DC13074A | SUPPORT | 25 | 20 | 25 | 30 | ⚠️ 20, 40 | 12 |
| 271 | `KSB LCC-H200` | VOLVO TAD1643VE-HD; VOLVO TAD1643VE; VOLVO TAD1642VE; SCANIA DC16074A | SUPPORT | 25 | 20 | 25 | 30 | ⚠️ 20, 40 | 12 |
| 272 | `LEGRA140` | MULTIFLO | SUPPORT | 50 | 33 | 50 | 73 | ⚠️ 13 | 2 |
| 273 | `Lighting Tower - Coates - ALT3500-L` | COATES HIRE | SUPPORT | 2 | 1 | 2 | 2 | — | 1 |
| 274 | `LIGHTING TOWER, ALLMAKES, LED, TL4` | ALLMAKES | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 275 | `LOADER, WHEEL, CAT, 966F` | 966F | SUPPORT | 50 | 40 | 50 | 60 | — | 1 |
| 276 | `LOADER, WHEEL, CAT, 966H` | 966H | SUPPORT | 50 | 40 | 50 | 60 | — | 1 |
| 277 | `LOADER, WHEEL, CATERPILLAR, 966H` | 966H | SUPPORT | 50 | 40 | 50 | 60 | — | 1 |
| 278 | `LOWBOY, VOLVO, FMX480` | FMX480 | SUPPORT | 35 | 28 | 35 | 42 | — | 3 |
| 279 | `LS4-1400` | PATRIA | SUPPORT | 14 | 11 | 14 | 17 | ⚠️ 0, 1 | 6 |
| 280 | `LS42000` | PATRIA; PDP | SUPPORT | 2 | 2 | 2 | 2 | — | 2 |
| 281 | `LS46000` | PATRIA; PDP | SUPPORT | 2 | 2 | 2 | 2 | — | 2 |
| 282 | `LSA6x8` | MULTIFLO | SUPPORT | 40 | 23 | 40 | 63 | — | 2 |
| 283 | `LSCWKUB-60HZ-T4F` | DOOSAN | SUPPORT | 1 | 1 | 1 | 1 | ⚠️ 13 | 2 |
| 284 | `LUBE TRUCK, HINO, FM260JD` | FM260JD | SUPPORT | 35 | 28 | 35 | 42 | — | 3 |
| 285 | `Lubrication Truck` | SCANIA; NISSAN | SUPPORT | 24 | 18 | 24 | 30 | ⚠️ 16 | 2 |
| 286 | `LV PAMA` | LV PAMA | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 287 | `LV, AMBULANCE, MITSUBISHI, TRITON 4X4` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 288 | `LV, Fortuner, 2.4 VRZ, 4x4 , PM 01` | FORTUNER 2.4 VRZ | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 289 | `LV, MITSUBISHI, TRITON-HDX, 4X4 (ERT)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 290 | `LV, TOYOTA HILUX, 4X4, Type E (ADM02)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 291 | `LV, TOYOTA HILUX, 4X4, Type E (ADM04)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 292 | `LV, TOYOTA HILUX, 4X4, Type E (AMG01)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 293 | `LV, TOYOTA HILUX, 4X4, Type E (AMG07)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 294 | `LV, TOYOTA HILUX, 4X4, Type E (AMG09)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 295 | `LV, TOYOTA HILUX, 4X4, Type G (AMG12)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 296 | `LV-Adelian` | MITSUBISHI; TOYOTA | SUPPORT | 1 | 1 | 1 | 1 | — | 4 |
| 297 | `LV-Adelian-Ambulance` | MITSUBISHI; SUZUKI | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 298 | `LV-Gatra` | MITSUBISHI; TOYOTA | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 299 | `LV-KT` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 300 | `LV-Serasi` | TOYOTA | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 301 | `M51` | KAESER | SUPPORT | 12 | 5 | 12 | 14 | — | 1 |
| 302 | `Maniscopic (New)` | MANITOU | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 303 | `MEB-420EXHV` | MULTIFLO | SUPPORT | 40 | 23 | 40 | 63 | ⚠️ 50 | 4 |
| 304 | `Mega Tower` | PATRIA; KUBOTA | SUPPORT | 1 | 1 | 1 | 1 | ⚠️ 2 | 6 |
| 305 | `MF-420E` | MULTIFLO; WARMAN | SUPPORT | 40 | 23 | 40 | 63 | — | 4 |
| 306 | `MF420EX` | WARMAN | SUPPORT | 40 | 23 | 40 | 63 | — | 2 |
| 307 | `MF420EXHV` | MULTIFLO; KOMATSU | SUPPORT | 40 | 23 | 40 | 63 | — | 3 |
| 308 | `MFV-W420B` | MULTIFLO | SUPPORT | 40 | 23 | 40 | 63 | — | 2 |
| 309 | `MFV290C` | MULTIFLO; WARMAN | SUPPORT | 13 | 8 | 13 | 20 | — | 3 |
| 310 | `MFV420EXHV` | MULTIFLO | SUPPORT | 40 | 23 | 40 | 63 | — | 2 |
| 311 | `MILLER` | MILLER | SUPPORT | 10 | 4 | 10 | 12 | — | 1 |
| 312 | `Mini Tower` | KUBOTA | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 313 | `Minibus,Mitsubishi,4x4,Cap. 29 seats` | BUS; MERCEDES | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 314 | `MITSUBISHI` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 315 | `Mitsubishi Pajero` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 316 | `MITSUBISHI, PAJERO SPORT-GLX, 4x4 (PM03)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 317 | `MITSUBISHI, PAJERO SPORT-GLX, 4x4 (PM04)` | PAJERO SPORT,GLX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 318 | `MITSUBISHI, TRITON, 4X4, HDX (ADM 01)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 319 | `MITSUBISHI, TRITON, 4X4, HDX (AMG 05)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 320 | `MITSUBISHI, TRITON, 4X4, HDX (AMG02)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 321 | `MITSUBISHI, TRITON, 4X4, HDX (AMG06)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 322 | `MITSUBISHI, TRITON, 4X4, HDX (AMG10)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 323 | `MITSUBISHI, TRITON, 4X4, HDX (AMG11)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 324 | `MITSUBISHI, TRITON, 4X4, HDX (AMG13)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 325 | `MITSUBISHI, TRITON, 4X4, HDX (AMG15)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 326 | `MITSUBISHI, TRITON, 4X4, HDX (D&B02)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 327 | `MITSUBISHI, TRITON, 4X4, HDX (ENG04)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 328 | `MITSUBISHI, TRITON, 4X4, HDX (FMS01)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 5 |
| 329 | `MITSUBISHI, TRITON, 4X4, HDX (MNG01)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 330 | `MITSUBISHI, TRITON, 4X4, HDX (MNG02)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 331 | `MITSUBISHI, TRITON, 4X4, HDX (MNG03)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 332 | `MITSUBISHI, TRITON, 4X4, HDX (MNG04)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 333 | `MITSUBISHI, TRITON, 4X4, HDX (MNG05)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 334 | `MITSUBISHI, TRITON, 4X4, HDX (MNG06)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 335 | `MITSUBISHI, TRITON, 4X4, HDX (MNG07)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 336 | `MITSUBISHI, TRITON, 4X4, HDX (MNG08)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 337 | `MITSUBISHI, TRITON, 4X4, HDX (MNG09)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 338 | `MITSUBISHI, TRITON, 4X4, HDX (MNV01)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 339 | `MITSUBISHI, TRITON, 4X4, HDX (SHE02)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 340 | `MITSUBISHI, TRITON, 4X4, HDX (SHE04)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 341 | `MITSUBISHI, TRITON, 4X4, HDX (SVY01)` | STRADA-TRITON | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 342 | `MITSUBISHI, TRITON, 4X4, HDX (SVY03)` | PAJERO SPORT,GLX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 343 | `Motor Grader - Komatsu - GD705-4` | KOMATSU | SUPPORT | 16 | 12 | 16 | 25 | ⚠️ 21 | 2 |
| 344 | `MT 1740 SLT` | Manitou | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 345 | `MT-X1840 E3` | Manitou | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 346 | `MT1440` | Manitou | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 347 | `MT1440SLT` | MANITOU | — | 10 | 8 | 10 | 12 | — | 1 |
| 348 | `Mud Pump` | DREDGERPUMP12/10 | SUPPORT | 64 | 51 | 64 | 77 | — | 1 |
| 349 | `NMR 71` | ISUZU | SUPPORT | 9 | 7 | 9 | 10 | — | 1 |
| 350 | `NQR 71 EC` | ISUZU | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 351 | `NQR71ECE2-1 - ISUZU MBBIS` | ISUZU | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 352 | `P124CB4X4ST` | SCANIA | SUPPORT | 18 | 13 | 21 | 25 | — | 1 |
| 353 | `P124GB6X6CT` | SCANIA | SUPPORT | 48 | 38 | 48 | 57 | — | 1 |
| 354 | `P360CB6X6FT` | SCANIA | SUPPORT | 26 | 20 | 28 | 33 | — | 1 |
| 355 | `P360CB6X6WT` | Nissan | SUPPORT | 26 | 16 | 26 | 32 | — | 1 |
| 356 | `P380CB6X6AM` | SCANIA | HAULING | 48 | 38 | 48 | 57 | ⚠️ 24, 35 | 3 |
| 357 | `P380CB6X6CT` | NISSAN | SUPPORT | 32 | 20 | 32 | 38 | — | 1 |
| 358 | `P380CB6X6EHZ` | Volvo | SUPPORT | 48 | 38 | 48 | 57 | ⚠️ 46 | 3 |
| 359 | `P380CB6X6FT` | SCANIA | SUPPORT | 24 | 18 | 25 | 30 | — | 1 |
| 360 | `P380CB6X6LO` | SCANIA | SUPPORT | 24 | 18 | 25 | 30 | — | 2 |
| 361 | `P380CB6X6WT` | SCANIA | SUPPORT | 26 | 20 | 26 | 33 | ⚠️ 28 | 3 |
| 362 | `P410B 6X6 DC` | Scania | SUPPORT | 48 | 38 | 48 | 57 | ⚠️ 30, 46 | 3 |
| 363 | `P410CB6X6LO` | SCANIA | SUPPORT | 26 | 20 | 27 | 33 | ⚠️ 30 | 2 |
| 364 | `P410CB8x4` | SCANIA | HAULING | 26 | 20 | 26 | 33 | — | 1 |
| 365 | `P420CB-6x4` | Scania | SUPPORT | 20 | 16 | 20 | 24 | — | 1 |
| 366 | `Pajero Sport` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 367 | `Pajero Sport2,5L Exceed (4X27, 5M/1)` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 368 | `PB-Bagong` | HINO; MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 4 |
| 369 | `PB-Gatra` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 370 | `PB-Pamandiri` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 2 |
| 371 | `PC 200-8` | HINO; Komatsu | SUPPORT | 12 | 9 | 12 | 14 | ⚠️ 9 | 3 |
| 372 | `PC 210` | KOMATSU | LOADING | 10 | 6 | 10 | 14 | — | 1 |
| 373 | `PC 300-8` | KOMATSU | LOADING | 21 | 13 | 21 | 30 | — | 1 |
| 374 | `PC-200-10` | Komatsu | SUPPORT | 12 | 8 | 12 | 19 | ⚠️ 9, 16 | 3 |
| 375 | `PC1250-11` | KOMATSU | LOADING | 59 | 48 | 59 | 81 | — | 1 |
| 376 | `PC1250-11R` | KOMATSU | LOADING | 59 | 48 | 59 | 81 | — | 1 |
| 377 | `PC1250SP8` | KOMATSU | LOADING | 64 | 52 | 64 | 87 | — | 1 |
| 378 | `PC200-8MO` | KOMATSU | SUPPORT | 12 | 8 | 12 | 19 | ⚠️ 9, 16 | 3 |
| 379 | `PC2000-11R` | KOMATSU | LOADING | 100 | 84 | 100 | 147 | — | 1 |
| 380 | `PC2000-8` | KOMATSU | LOADING | 100 | 84 | 100 | 147 | — | 2 |
| 381 | `PC210-10 MO-BMC` | KOMATSU | SUPPORT | 12 | 6 | 12 | 14 | — | 1 |
| 382 | `PC210-10 MO-PJPN` | Komatsu | SUPPORT | 12 | 6 | 12 | 14 | — | 1 |
| 383 | `PC210-10 MO-REP` | Komatsu | SUPPORT | 12 | 6 | 12 | 14 | — | 1 |
| 384 | `PC300-8` | KOMATSU | LOADING | 21 | 13 | 21 | 30 | — | 2 |
| 385 | `PC300-8 MO-BMC` | Komatsu | SUPPORT | 25 | 13 | 25 | 30 | — | 1 |
| 386 | `PC300-8 MO-EBS` | Komatsu | SUPPORT | 25 | 13 | 25 | 30 | — | 1 |
| 387 | `PC300-8 MO-PJPN` | Komatsu | SUPPORT | 25 | 13 | 25 | 30 | — | 1 |
| 388 | `PC300-8 MO-REP` | Komatsu | SUPPORT | 25 | 13 | 25 | 30 | — | 1 |
| 389 | `PC3400` | KOMATSU | LOADING | 195 | 145 | 195 | 235 | — | 1 |
| 390 | `PC400LCSE-8R` | KOMATSU | SUPPORT | 32 | 26 | 32 | 48 | ⚠️ 40 | 3 |
| 391 | `PC400SE8` | KOMATSU | LOADING | 29 | 23 | 29 | 40 | — | 1 |
| 392 | `PC8508R1` | KOMATSU | LOADING | 38 | 30 | 38 | 55 | — | 2 |
| 393 | `PL30P` | Towerlamp | SUPPORT | 2 | 1 | 2 | 2 | — | 2 |
| 394 | `PLT3500N-EL` | Coates Service | SUPPORT | 2 | 1 | 2 | 2 | — | 1 |
| 395 | `Prime Mover` | KOMATSU | SUPPORT | 39 | 25 | 39 | 53 | — | 1 |
| 396 | `PS120` | Volvo; MITSUBISHI | SUPPORT | 25 | 20 | 25 | 30 | ⚠️ 1 | 2 |
| 397 | `PS120 (8246LR)` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 398 | `PUMP, BOOSTER, KSB, DND 150, CAT C15` | DND 150 | SUPPORT | 20 | 16 | 20 | 24 | ⚠️ 50 | 3 |
| 399 | `PUMP, DEWATERING, KSB, DND 150, CAT C15` | DND 150 | SUPPORT | 20 | 16 | 20 | 24 | ⚠️ 50 | 3 |
| 400 | `PUMP, DEWATERING, KSB, DND200-5HX` | DND200 | SUPPORT | 20 | 16 | 20 | 24 | ⚠️ 13, 50 | 3 |
| 401 | `PUMP, DEWATERING, WEIR, MF385HP, CAT C13` | MF385HP | SUPPORT | 45 | 36 | 45 | 54 | ⚠️ 13 | 3 |
| 402 | `PUMP, DND200 c/w PONTOON 16MA0101` | DND200 | SUPPORT | 20 | 16 | 20 | 24 | ⚠️ 13 | 3 |
| 403 | `PUMP, DND200 c/w PONTOON 16MA0108` | DND200 | SUPPORT | 20 | 16 | 20 | 24 | ⚠️ 13 | 3 |
| 404 | `PUMP, KSB, DND150, BOOSTER, CAT C15` | DND 150 | SUPPORT | 20 | 16 | 20 | 24 | ⚠️ 50 | 3 |
| 405 | `PUMP, KSB, DND200-MHX, CAT C27` | DND200-MHX | SUPPORT | 20 | 16 | 20 | 24 | ⚠️ 13, 50 | 3 |
| 406 | `PUMP, KSB, LSA 6X6-25, CAT C27` | LSA 6X8-25 | SUPPORT | 40 | 23 | 40 | 63 | — | 4 |
| 407 | `PUMP, KSB, LSA 6X8-25, CAT C27` | LSA 6X8-25 | SUPPORT | 40 | 23 | 40 | 63 | — | 3 |
| 408 | `PUMP, KSB, LSA 6X8-25, CAT C27, 16PU2382` | TWM06367 | SUPPORT | 40 | 23 | 40 | 63 | — | 3 |
| 409 | `PUMP, MULTIFLO, MF290[c/w16MA0120]` | MF290 | SUPPORT | 45 | 36 | 45 | 54 | ⚠️ 13 | 3 |
| 410 | `PUMP, MULTIFLO, MF420EXHV, CAT C27` | MF420EXHV | SUPPORT | 45 | 36 | 45 | 54 | ⚠️ 40 | 3 |
| 411 | `PUMP, MULTIFLO, MF420[c/w16MA0110]` | MF420 | SUPPORT | 45 | 36 | 45 | 54 | ⚠️ 40 | 3 |
| 412 | `PUMP, SLURRY, ELC, REL, DRAGFLOW 1204B` | DRAGFLOW 1204B | SUPPORT | 64 | 51 | 64 | 77 | — | 1 |
| 413 | `R620PM` | SCANIA | SUPPORT | 34 | 1 | 1 | 1 | — | 1 |
| 414 | `RF-85MW` | MULTIFLO | SUPPORT | 50 | 33 | 50 | 73 | — | 3 |
| 415 | `Robex 210W-9S` | HYUNDAI | SUPPORT | 10 | 8 | 10 | 12 | ⚠️ 9 | 2 |
| 416 | `SAKAI 700D-BMC` | Komatsu | SUPPORT | 4 | 10 | 17 | 20 | — | 1 |
| 417 | `SAKAI 700D-EBS` | Komatsu | SUPPORT | 4 | 10 | 17 | 20 | — | 1 |
| 418 | `SAKAI 700D-PJPN` | Komatsu | SUPPORT | 24 | 10 | 17 | 20 | — | 1 |
| 419 | `Service Truck` | SCANIA | SUPPORT | 24 | 18 | 24 | 30 | — | 1 |
| 420 | `SK 200-10` | KOBELCO | SUPPORT | 12 | 6 | 12 | 14 | — | 2 |
| 421 | `SKF11` | Drilling | SUPPORT | 30 | 24 | 30 | 36 | — | 1 |
| 422 | `SKF50` | Drilling | SUPPORT | 43 | 34 | 43 | 51 | — | 1 |
| 423 | `Steeming Truck` | SCANIA | SUPPORT | 24 | 18 | 24 | 30 | — | 1 |
| 424 | `STG230C-10S` | SANY | SUPPORT | 10 | 8 | 10 | 12 | — | 2 |
| 425 | `Sump Pump` | MILLER | SUPPORT | 39 | 27 | 39 | 50 | ⚠️ 13, 40 | 5 |
| 426 | `SYKES XH-150` | CATERPILLAR C-12; CAT | SUPPORT | 50 | 40 | 50 | 60 | ⚠️ 40 | 3 |
| 427 | `TA120` | FUSHENG | SUPPORT | 12 | 5 | 12 | 14 | — | 1 |
| 428 | `TF105` | YANMAR TF105 | SUPPORT | 2 | 1 | 2 | 2 | — | 1 |
| 429 | `TF65` | YANMAR TF65 | SUPPORT | 2 | 1 | 2 | 2 | — | 1 |
| 430 | `TF85` | YANMAR TF85 | SUPPORT | 2 | 1 | 2 | 2 | — | 1 |
| 431 | `Tower Lamp` | PDP; PATRIA; MULTIFLO | SUPPORT | 2 | 1 | 2 | 2 | — | 8 |
| 432 | `TOWER LAMP. QLT M10` | ATLAS COPCO | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 433 | `TOYOTA` | TOYOTA | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 434 | `Toyota Hilux Diesel  2.4G Double Cabin 4x4` | Toyota | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 435 | `TOYOTA HILUX, 4X4, Type E (AMG05)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 436 | `TOYOTA HILUX, 4X4, Type E (SCM01)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 437 | `TOYOTA HILUX, 4X4, Type G (ENG03)` | HILUX | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 438 | `TR500EX` | Crawler Hitachi | SUPPORT | 20 | 16 | 20 | 24 | — | 1 |
| 439 | `TRAILER, LOWBOY, SSB` | LOWBOY ,80T | SUPPORT | 50 | 40 | 50 | 60 | — | 1 |
| 440 | `TRITON` | MITSUBISHI | SUPPORT | 1 | 1 | 1 | 1 | — | 5 |
| 441 | `TRUCK, CRANE, IVECO, TRAKKER, AD380T44W,` | AD380T44W | SUPPORT | 24 | 19 | 24 | 29 | — | 1 |
| 442 | `TRUCK, CRANE, VOLVO, FM66R, 6X6` | FM66R | SUPPORT | 26 | 21 | 26 | 31 | — | 3 |
| 443 | `TRUCK, CRANE, VOLVO, FMX440, 6X6, 15T` | FMX440 | SUPPORT | 26 | 21 | 26 | 31 | — | 3 |
| 444 | `TRUCK, DUMP, CAT, 777, 100T` | 777 | HAULING | 65 | 45 | 65 | 88 | — | 1 |
| 445 | `TRUCK, DUMP, CAT, 777D` | 777D | HAULING | 65 | 45 | 65 | 88 | — | 1 |
| 446 | `TRUCK, DUMP, CAT, 777E` | 777E | HAULING | 65 | 45 | 65 | 88 | — | 1 |
| 447 | `TRUCK, DUMP, CATERPILLAR, 777E, 100T` | 777E | HAULING | 65 | 45 | 65 | 88 | — | 1 |
| 448 | `TRUCK, DUMP, DEVELON, DT95` | DT95 | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 449 | `TRUCK, DUMP, HINO, ZS1EPPD-4141` | ZS1EPPD-4141 | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 450 | `TRUCK, DUMP, HINO, ZS1EPRD528-4141` | ZS1EPRD528-4141 | HAULING | 30 | 24 | 30 | 36 | — | 1 |
| 451 | `TRUCK, DUMP, KOMATSU, HD785-7` | HD785-7 | HAULING | 77 | 58 | 77 | 93 | — | 1 |
| 452 | `TRUCK, DUMP, VOLVO, FMX-400 6x4` | FMX-400 6x4 | HAULING | 26 | 21 | 26 | 31 | ⚠️ 35 | 3 |
| 453 | `TRUCK, DUMP, VOLVO, FMX-440 8X4` | FMX-440 8X4 | HAULING | 30 | 24 | 30 | 36 | ⚠️ 35 | 3 |
| 454 | `TRUCK, FUEL, IVECO, TRAKKER 440, 6X6 25KL` | AD380T44W | SUPPORT | 24 | 19 | 24 | 29 | — | 1 |
| 455 | `TRUCK, FUEL, VOLVO, FMX440, 6X6 25KL` | FMX440 | SUPPORT | 26 | 21 | 26 | 31 | — | 3 |
| 456 | `TRUCK, FUEL, VOLVO, FMX440, 6X6, 25KL` | FMX440 | SUPPORT | 26 | 21 | 26 | 31 | — | 3 |
| 457 | `TRUCK, LIGHT, VOLVO , FM440,33T` | Volvo FM440; VOLVO | HAULING | 30 | 24 | 30 | 36 | ⚠️ 35 | 2 |
| 458 | `TRUCK, LIGHT, VOLVO , FM440,34T` | Volvo FM440; VOLVO | HAULING | 30 | 24 | 30 | 36 | ⚠️ 35 | 2 |
| 459 | `TRUCK, LIGHT, VOLVO , FM440,35T` | Volvo FM440; VOLVO | HAULING | 30 | 24 | 30 | 36 | ⚠️ 35 | 2 |
| 460 | `TRUCK, LIGHT, VOLVO , FM440,36T` | Volvo FM440; VOLVO | HAULING | 30 | 24 | 30 | 36 | ⚠️ 35 | 2 |
| 461 | `TRUCK, LIGHT, VOLVO , FM440,37T` | Volvo FM440; VOLVO | HAULING | 30 | 24 | 30 | 36 | ⚠️ 35 | 2 |
| 462 | `TRUCK, LIGHT, VOLVO , FM440,41T` | VOLVO | HAULING | 35 | 30 | 33 | 40 | — | 1 |
| 463 | `TRUCK, LIGHT, VOLVO , FM440,42T` | Volvo FM440; VOLVO | HAULING | 30 | 24 | 30 | 36 | ⚠️ 35 | 2 |
| 464 | `TRUCK, MANHAUL, IVECO, AD240T38W, 4X4, C` | AD240T38W | SUPPORT | 24 | 19 | 24 | 29 | ⚠️ 1 | 3 |
| 465 | `TRUCK, MANHAUL, IVECO, ASTRA HD9420, 4X4` | HD9 4442 80 | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 1 | 3 |
| 466 | `TRUCK, MANHAUL, IVECO, HD94442, 4X4` | HD9 4442 80 | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 1 | 3 |
| 467 | `TRUCK, MANHAUL, IVECO, TRAKKER 380, 4X4` | AD240T38W | SUPPORT | 24 | 19 | 24 | 29 | ⚠️ 1 | 3 |
| 468 | `TRUCK, MANHAUL, VOLVO, FMX330, 4X4, 40 SEAT` | FMX330 | SUPPORT | 26 | 21 | 26 | 31 | ⚠️ 1 | 5 |
| 469 | `TRUCK, P-MOVER, VOLVO, FMX440, 6X6` | FMX440 | SUPPORT | 26 | 21 | 26 | 31 | — | 3 |
| 470 | `TRUCK, SERVICE, IVECO, ASTRA HD9420, 4X4` | HD9 4442 80 | SUPPORT | 30 | 24 | 30 | 36 | — | 2 |
| 471 | `TRUCK, SERVICE, VOLVO, FMX440, 6X6` | FMX440 | SUPPORT | 26 | 21 | 26 | 31 | — | 3 |
| 472 | `TRUCK, SHUTDOWN, SCANIA, P360B, 6X6 ` | P360B | SUPPORT | 30 | 24 | 30 | 36 | — | 3 |
| 473 | `TRUCK, TIRE, VOLVO, FMX440, 6X6` | FM 66 R | SUPPORT | 35 | 28 | 35 | 42 | — | 3 |
| 474 | `TRUCK, WASH, IVECO, AD380T44W, 6X6, 20KL` | AD380T44W | SUPPORT | 24 | 19 | 24 | 29 | — | 2 |
| 475 | `TRUCK, WASH, VOLVO, FMX440, 6X6, 20KL` | FMX440 | SUPPORT | 26 | 21 | 26 | 31 | — | 4 |
| 476 | `TRUCK, WATER, CATERPILLAR, 777D, 80KL` | 777D; CAT | SUPPORT | 65 | 45 | 65 | 88 | ⚠️ 73, 85 | 3 |
| 477 | `TRUCK, WATER, IVECO, TRAKKER 440, 8X4` | AD410T44H; AD380T44W | SUPPORT | 24 | 19 | 24 | 29 | — | 6 |
| 478 | `TRUCK, WELDING, VOLVO, FMX440, 6X6` | FMX440 | SUPPORT | 26 | 21 | 26 | 31 | — | 3 |
| 479 | `Tyre Handler` | KOMATSU | SUPPORT | 19 | 12 | 19 | 26 | — | 1 |
| 480 | `TYRE HANDLER, LIU GONG, CLG835HM` | CLG835HM | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 481 | `TZA520PPN` | NISSAN | SUPPORT | 40 | 32 | 40 | 48 | — | 1 |
| 482 | `TZA520YHNLT` | NISSAN | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 483 | `TZA52PPNCT` | NISSAN | SUPPORT | 40 | 32 | 40 | 48 | — | 1 |
| 484 | `VOLVO FH 16` | VOLVO | HAULING | 35 | 30 | 35 | 40 | — | 1 |
| 485 | `VOLVO FH 610` | VOLVO | HAULING | 35 | 30 | 35 | 40 | — | 1 |
| 486 | `VOLVO TAD1643VE-HD` | VOLVO TAD1643VE-HD | SUPPORT | 25 | 20 | 25 | 30 | ⚠️ 40 | 2 |
| 487 | `VT8K-LED` | GENERAC | SUPPORT | 2 | 1 | 2 | 2 | — | 1 |
| 488 | `WA380` | KOMATSU | SUPPORT | 17 | 13 | 17 | 22 | — | 1 |
| 489 | `WA3803` | KSB | SUPPORT | 40 | 23 | 40 | 63 | — | 1 |
| 490 | `WA6003TY` | KSB; MULTIFLO | SUPPORT | 40 | 23 | 40 | 63 | — | 2 |
| 491 | `Water Pump` | WARMAN; MULTIFLO; KSB | SUPPORT | 8 | 5 | 8 | 10 | ⚠️ 2, 12, 13, 39, 40 | 10 |
| 492 | `WATER PUMP, Coates,  XH 200` | XH 200 | SUPPORT | 20 | 16 | 20 | 24 | ⚠️ 13, 40 | 3 |
| 493 | `WATER PUMP, Multiflo, MF420A05Y-IMP` | MF420A05Y-IMP | SUPPORT | 45 | 36 | 45 | 54 | ⚠️ 40 | 3 |
| 494 | `WATER PUMP, Volvo Penta KSB, EK1343-150 SS` | EK1343-150 SS | SUPPORT | 35 | 28 | 35 | 42 | ⚠️ 40 | 3 |
| 495 | `WATER PUMP, Volvo Penta KSB, LCC-H200-610.5K AB M1` | LCC-H200-610.5K AB M1 | SUPPORT | 30 | 24 | 30 | 36 | ⚠️ 40, 50 | 3 |
| 496 | `Water Truck` | SCANIA; KOMATSU | SUPPORT | 26 | 20 | 26 | 33 | ⚠️ 28, 69, 77 | 6 |
| 497 | `WATER TRUCK, MERCEDES BENZ, MB AXOR 2528CX` | MB AXOR 2528CX | SUPPORT | 30 | 24 | 30 | 36 | — | 3 |
| 498 | `WATER TRUCK, NISSAN QUON, CWB6BLLDN2` | CWB6BLLDN2; NISSAN | SUPPORT | 24 | 19 | 24 | 29 | — | 5 |
| 499 | `WD6003` | KSB | SUPPORT | 28 | 18 | 46 | 76 | — | 1 |
| 500 | `WE205D-BMC` | Volvo | SUPPORT | 16 | 8 | 18 | 22 | — | 1 |
| 501 | `Welder, AC ARC` | PANASONIC | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 502 | `Welder, CO1` | MILLER | SUPPORT | 10 | 8 | 10 | 12 | — | 3 |
| 503 | `Welder, CO2` | MILLER | SUPPORT | 10 | 8 | 10 | 12 | — | 3 |
| 504 | `WELDER, DIESEL, MILLER BIG BLUE, AIR PAK` | TD2011L04W | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 505 | `WELDER, DIESEL, MILLER, BIG BLUE, 600X` | 600X | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 506 | `Welder, Machine` | MILLER | SUPPORT | 10 | 8 | 10 | 12 | — | 3 |
| 507 | `WELDING MACHINE, ELECTRIC, MILLER, XMT 650, 650A @ 100%` | XMT 650 | SUPPORT | 1 | 1 | 1 | 1 | — | 1 |
| 508 | `Welding Travo` | MILLER | SUPPORT | 1 | 1 | 1 | 1 | — | 3 |
| 509 | `WELDING, DIESEL, MILLER, BIG BLUE, 401DX` | 401DX | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 510 | `WELDING, DIESEL, MILLER, BIG BLUE, 600X` | 600X | SUPPORT | 10 | 8 | 10 | 12 | — | 1 |
| 511 | `WELDING, ELECTRIC, MILLER, 405-S` | 405-S | SUPPORT | 10 | 8 | 10 | 12 | — | 3 |
| 512 | `WHEEL, HYUNDAI, ROBLOX210W-9S` | HYUNDAI | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 513 | `WS-6900XD ` | Western Star | HAULING | 38 | 35 | 38 | 41 | ⚠️ 35 | 3 |
| 514 | `WS-6900XD 6X4 ` | CUMMINS | HAULING | 38 | 35 | 38 | 41 | ⚠️ 34, 35 | 3 |
| 515 | `WS-6964SX` | CUMMINS; CAT  C - 16; WS-6964SX; CAT | HAULING; SUPPORT | 38 | 35 | 38 | 41 | ⚠️ 1, 34, 35 | 8 |
| 516 | `XAHS38 Kd` | ATLAS COPCO | SUPPORT | 13 | 10 | 13 | 16 | — | 3 |
| 517 | `XAS` | ATLAS COPCO | SUPPORT | 5 | 4 | 5 | 6 | — | 1 |
| 518 | `ZX 470 LC-5G` | HITACHI | LOADING | 28 | 22 | 28 | 33 | ⚠️ 35 | 2 |
| 519 | `ZX-350` | Hitachi | LOADING | 25 | 20 | 25 | 30 | — | 1 |
| 520 | `ZX-470-LC` | Hitachi | LOADING | 27 | 17 | 27 | 34 | — | 1 |
| 521 | `ZX-490-LC` | Hitachi | LOADING | 28 | 19 | 28 | 36 | — | 1 |
| 522 | `ZX210F-5G` | HITACHI | LOADING | 10 | 8 | 10 | 12 | — | 1 |
| 523 | `ZX470LC-5G` | HITACHI | LOADING | 30 | 24 | 30 | 36 | — | 1 |
| 524 | `ZX890LCH-79` | HITACHI | LOADING | 30 | 24 | 30 | 36 | — | 1 |

*524 unit types; 131 with conflicting duplicate values (⚠️).*
