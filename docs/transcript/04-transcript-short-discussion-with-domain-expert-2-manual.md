# Transkrip Diskusi Data Study Case
**Konteks:** Diskusi Singkat terkait Data Study Case bersama Domain Expert dari Kompetisi Hackathon Kideco Innovation Challenge (KIC) ke-2.

---

**Raisha:** Ada yang 25 sama 35 tuh beda-beda ya, Mbak. mmm.. Kosong dia, ya, inputan.
**Perwakilan KIDECO 1:** Oh, kalau misalnya inputan itu biasanya kita angka dummy juga, atau nggak kita ngitung-ngitung sendiri simulasi kalau misalnya speed-nya segitu, gitu.
**Raisha:** Ini speed?
**Perwakilan KIDECO 1:** Iya, ngikutin yang satuan km.
**Raisha:** Terus yang 10 kilometer ini? Speed juga?
**Perwakilan KIDECO 1:** Iya jadi... soalnya, kita tuh kadang suka ngitung di sini, karena ini kan bener-beneran sheet simulasi kita buat ngitung gitu sekalian jadi acuan sama data gitu kan, data master lah. Nah, kadang kan karena ini yang megang banyak, terus udah kayak gitu...
**Perwakilan KIDECO 2:** Terus ngitung...
**Perwakilan KIDECO 1:** He'eh, abis ngitung lupa dihapus. Soalnya ini inputan kan?
**Raisha:** Iya.
**Perwakilan KIDECO 1:** Coba lihat ini. Heeh. Inputan juga ya?
**Raisha:** Eh ini enggak di-input sih. Dia kan hasil hitung ini ya...
**Perwakilan KIDECO 1:**  He'eh he'eh cuman dibagi aja. Nah ini inputan biasa sih ini kayaknya simulasi deh kalau misalnya speed-nya segitu.
**Raisha:** Oh.
**Perwakilan KIDECO 1:** Hitungan simulasi speed. Tapi kalau misalnya buat dipakai di mana, itu kayak di sheet lain yang kita nggak pakai. Buat di sini... buat di KIC ini gitu. Jadi kalau misalnya nanya ini kepakai apa nggak, kayaknya nggak. Yang jadi acuan kita yang 39 itu aja.
**Raisha:** Yang ini?
**Perwakilan KIDECO 1:** Itu doang.
**Raisha:** Yang 39 ini aja?
**Rizky:** Yang mana?
**Raisha:** Ini.
**Rizky:** Yang hijau. Oh.
**Perwakilan KIDECO 1:** Yang hijau, betul.
**Raisha:** Berarti kalau gitu, buat dashboard-nya tuh dia selalu pakai distance-nya statis 3,9 atau bisa beda gitu?
**Perwakilan KIDECO 2:** 3, statis tuh dalam waktu bulanan. Misalnya, Kideco punya plan bulan Agustus harus ambil OB-nya misalnya 1 juta, batu baranya 500.000, dengan distance 3,9, jadi udah kita kunci di 3,9.
**Rizky:** Ooo.
**Perwakilan KIDECO 1:** Jadi untuk case ini ngambilnya yang 3.900 meter aja.
**Perwakilan KIDECO 2:** Jadi udah pasti yang itu ya, ini di bulan depan ya kemungkinan bisa berubah. Bisa berubah, bisa naik atau bisa turun.
**Raisha:** Distance di sini tuh maksudnya keseluruhan perjalanan gitu kah, apa?
**Perwakilan KIDECO 2:** Jadi dari front kerja, tempat galian, sampai ke disposal, namanya, nah itu yang dihitung distance. Untuk... eh.. tipe unit HD, HD ini truk yang kuning itu kan.
**Perwakilan KIDECO 1:** Titik awal sampai titik akhir ya si HD itu segitu gitu loh.
**Raisha:** Satu kali circle?
**Perwakilan KIDECO 2:** Satu kali jalan.
**Perwakilan KIDECO 1:** Satu kali jalan, bukan circle. Bukannya pulang pergi ya, tapi pergi doang.
**Perwakilan KIDECO 2:** Pergi doang tuh 3,9, nanti balik lagi 3,9 lagi.
**Raisha:** Jauh ya.
**Perwakilan KIDECO 1:** Iya, 3,9 kilo.
**Perwakilan KIDECO 2:** Biasanya, tambang yang makin tua, makin jauh distance-nya.
**Raisha:** Karena makin jauh ngeruknya.
**Perwakilan KIDECO 2:** Iya.
**Perwakilan KIDECO 1:** Lokasinya makin jauh.
**Rizky:** Masuk akal.
**Perwakilan KIDECO 2:** Iya ya ya. Kalau yang masih ada kita ada dua disposal kan, inpit dump sama outpit dump. Inpit dump tuh yang di dalam tambangnya. Jadi ketika udah selesai digali batubaranya udah nggak ekonomis lagi, biasanya kita timbun lagi. Nah, timbunnya tuh pakai material ini. Jadi ngurangin distance-nya di situ. Cuman kalau case-nya 3,9 biasanya jauh dia keluar.
**Perwakilan KIDECO 1:** Jarak dia ngambil sama dia naruhnya jauh.
**Raisha:** Berarti ini per...
**Perwakilan KIDECO 1:** Per bulan. Heeh. Tapi kalau misalnya... iya... parameter hitungannya eh apa, fuel consumption-nya, ya di sheet yang itu tuh, tadi.
**Raisha:** Nah, terus sama yang itu juga tadi, yang terkait inputan, fuel consumption.
**Rendy:** Per hari itu ya?
**Raisha:** Iya, yang BCM ini, itu dia diinputnya per jam, dalam satu shift itu dia nginput per jam atau per habis shift gitu?
**Perwakilan KIDECO 1:** Kalau misalnya BCM itu per shift ya mas ya maksudnya ya?
**Perwakilan KIDECO 2:** Itu kan kalau rumus productivity tuh dia BCM per jam per unit.
**Perwakilan KIDECO 1:** Itu formula.
**Perwakilan KIDECO 2:** Jadi misalnya ada satu fleet ya kita nyebutnya, ada satu excavator 5 DT atau 5 HD. Nah, 5 HD-nya ini, per unit bisa beda-beda productivity-nya. Iya. Misalnya unit HD 1 productivity-nya 100, betul. HD 2 150, nah itu nanti tergantung, lebih lebar lah parameternya. Betul. Cuman kita ambil yang rata-rata, unit 777 atau 785 atau triple berapa tuh, rata-rata productivity-nya di 100 BCM per jam. Jadi dalam waktu 1 jam dia bisa ngangkut 100 BCM.
**Perwakilan KIDECO 1:** Oh, BCM itu material kotornya si batu bara.
**Rizky:** Per jam.
**Rendy:** Meter kubik berarti ya?
**Raisha:** Berarti, kan misalkan dalam satu shift 12 jam tuh kerjanya gitu, terus berarti dia selama setiap satu jam satu jam itu selalu input atau diakumulatif dalam 12 jam?
**Perwakilan KIDECO 1:** Akumulatif.
**Perwakilan KIDECO 2:** Oh, nanti dibagi, ini.
**Perwakilan KIDECO 2:** Oh, dalam sehari misalnya dia dapat volumenya berapa per rit kan. Rit, misalnya dapat 1000, ternyata dia 10 rit, berarti kan 1000 dibagi 10, dapetlah hasil ininya.
**Perwakilan KIDECO 2:** Secara gampangnya sih gitu ya, cuman memang harus ada parameter-parameter yang diinput.
**Rizky:** Berarti kalau pada saat diinputkan ke sistem itu, dia yang per akumulatif ya?
**Perwakilan KIDECO 1:** Iya, rata-rata biasanya kita nginputnya yang productivity ini. Jadi kita ngelihatnya by productivity-nya tok.
**Raisha:** Sama itu, Kak, kalau misalkan rit, dia diisinya per satu shift diisi lagi tuh, satu shift diisi lagi atau berapa?
**Perwakilan KIDECO 2:** Per hari? HM, HM. HM tuh Hodometer, kalau di kita nyebutnya HM, kalau di motor misalnya, kamu ngisi motor 10 liter, di speedometer, odometer itu misalnya udah nyampe 100 kilo, berarti 100 kilo, eh dalam kamu ngisi 10 liter bensin itu bisa menempuh jarak 100 kilo.
**Raisha:** Sensor ya, berarti dia punya sensor?
**Perwakilan KIDECO 2:** Iya.
**Perwakilan KIDECO 1:** Ada sensor.
**Raisha:** Terus itu udah langsung masuk ke dalam master data atau gimana? Hasil fuel-nya?
**Perwakilan KIDECO 2:** Kalau kontraktor-kontraktor besar biasanya udah ada sistem. 
**Perwakilan KIDECO 1:**Manual sama sistem pokoknya ada dua. Ada manual sama sistem. Jadi data yang pokoknya data yang kita dapet tuh data excel. Atau Data yang ini tuh data dari kontraktor. Nanti kita olah di sini, kayak gitu.
**Perwakilan KIDECO 1:** Jadi ini-,Kenapa?
**Rendy:** Validasinya dari mana?
**Raisha:** Berarti yang ngisi kontraktor?
**Perwakilan KIDECO 1:** Yang ngisi kontraktor. Heeh. Kalau validasinya kita ada lagi divisi lain.
**Rizky:**Auditornya.
Heeh. Betul. Untuk mastiin apakah memang benar segitu yang dipakai. Betul sekali. Ya pokoknya bagian kita kayak analisa aja penggunaannya, sesuai nggak nih gitu, nanti validatornya bagian lain.
**Raisha:** Berarti kita cuman perlu tahu perhitungannya aja ya? Soalnya tadi kita mikir gitu kok misalkan kontraktor yang ngisi apa nggak bakal korupsi gitu. Ya.
**Rizky:** Pasti ada kecurangan.
**Perwakilan KIDECO 1:** Itu udah pasti.
**Perwakilan KIDECO 2:** Sebenarnya kalaupun misalnya kontraktornya ngisi kita ada kunci di manual book. Manual book setiap alat. Cuman kan nggak bisa kita pakai terus manual book. Semakin bertambahnya umur unit itu pasti kan akan semakin menurun performanya. Otomatis fuel rasionya juga pasti naik kan. Gitu, nah makanya kita nggak... nggak terlalu kunci di handbook. Eh, kita kuncinya by aktual yang dilaporkan sama si kontraktor. Cuman masalah dia nipu atau nggak, seharusnya sih nggak bisa ya, karena kan kelihatan aktual di lapangannya tuh, dan udah dikunci sama plan bulanan. Jadi ketika Kideco sebagai owner bikin plan bulanan buat kontraktor, itu juga pasti udah mempertimbangkan populasi sama keadaan unitnya si kontraktor-kontraktor ini. Makanya keluarlah hasilnya si productivity-nya dia.
**Raisha:** Berarti untuk sistem yang akan kami kembangkan ini itu untuk digunakan dari pekerja Kideco?
**Perwakilan KIDECO 2:** Iya. Sisi... Sisi dari ownernya. Karyawan Kideco-nya.
**Raisha:** Dia cuma buat kayak... laporan. Laporan iya, laporan aja.
**Rizky:** Jadi yang menggunakan sistemnya bukan kontraktor kan? Cuma ngasih data aja mereka, data nya diinput oleh operator Kideco kan?
**Perwakilan KIDECO 1:** Bukan, Datanya yang diinput oleh operator Kideco. Jadi hitungannya ini dia data analisanya cuman lebih gampang gitu sih.
**Raisha:** Dan nanti kira-kira dari operator ini bakal lebih prefer nginput satu-satu atau langsung ke import excel gitu ya, Kak?
**Perwakilan KIDECO 2:** Biasanya sih di... kalau aktual ya, aktual di sana, itu ada beberapa kontraktor yang sudah otomatis.
**Perwakilan KIDECO 1:** Otomatis.
**Perwakilan KIDECO 2:** Otomatis tuh jadi mereka pakai sistemnya real time monitoring. Langsung tersambung ke sistem. Divisi fleet management system-nya udah... udah ada semua. Jadi misalnya, ada satu HD yang memang misalnya pekerjaannya jaraknya 3,9 kilo. Cuman ketika di-review per jam, dia nggak nyampe productivity segitu. Nah nanti kelihatan tuh datanya, dari by GPS dan segala macam lah. Dia ke mana, atau misalnya dia idle, diam, atau misalnya sakit perut lah, atau makan siang. Itu kelihatan nanti kok nggak nyampe productivity-nya. Nah baru nanti biasanya kita collect tuh di akhir shift. Si kontraktor yang FMS-nya tadi collect di akhir shift, baru dikirimkan ke Kideco. Bahwa emang nggak achieve karena a b c d e, misalnya.
**Rizky:** Karena equipment, berarti ada yang idle, dan...
**Perwakilan KIDECO 1:** Heem, intinya pokoknya Kideco tuh terima data jadi plus alasannya kenapa nggak achieve. Ada lagi?
**Raisha:** Berarti...
**Rendy:** Kalau gitu berarti kalau untuk sasaran front audit itu di divisi audit yang kayak ada di... bukan ya?
**Perwakilan KIDECO 1:** Bukan. Pokoknya ranah kalian analis buat sistemnya aja gitu. 
**Raisha:** Jadi intinya yang kita ya bikin ini jadi otomatis. Otomatis, dan dibikin untuk digitalisasi loading, hauling, sama bikin yang dewatering itu.
**Perwakilan KIDECO 2:** Betul. Dewatering juga. Kalau semakin kalian banyak tahu terkait unit-unit tadi makin pusing.