/* Daftar anggota, kartu ID, impor teks, formulir anggota */
const PERAN=['Anggota','Pengurus'];
function vMembers(){
  if(S.form)return [memberFormCard()];
  /* Field saringan 'Semua wilayah' SUDAH DIHAPUS dari halaman ini:
     kartu anggota kini tampil BERKELOMPOK per wilayah, jadi penyaringan
     wilayah tidak diperlukan lagi. S.memberRegion tidak lagi dipakai
     sebagai saringan — nilai yang dipasang kartu wilayah di Home kini
     hanya menjadi SASARAN GULIR ke kelompok wilayah itu (lalu dibersihkan
     di sini, supaya tidak ada saringan tersembunyi yang menjebak pengguna
     tanpa cara mematikannya). Pencarian nama tetap bekerja lintas kelompok. */
  const fokusWilayah=S.memberRegion?labelKelompokWilayah(S.memberRegion):'';
  S.memberRegion='';
  const search=h('input',{type:'search',placeholder:'Cari nama, WhatsApp, kota, wilayah, atau nomor anggota'});
  search.value=S.memberQuery||'';
  const count=h('p',{class:'member-results-count'}),list=h('div',{class:'member-groups'});
  /* Pilihan tampilan daftar: 'grid' (ubin foto + nama seperti selama
     ini) atau 'nama' (daftar nama sederhana). Pilihan terakhir disimpan
     di perangkat (localStorage) supaya tidak perlu memilih ulang setiap
     membuka halaman; bila penyimpanan terblokir, pilihan hanya berlaku
     selama halaman ini terbuka. */
  const VIEW_KEY='sf_member_view';
  let viewMode='grid';
  try{viewMode=localStorage.getItem(VIEW_KEY)==='nama'?'nama':'grid'}catch(e){}
  function simpanViewMode(){try{localStorage.setItem(VIEW_KEY,viewMode)}catch(e){/* penyimpanan terblokir: pilihan tetap berlaku sesi ini */}}
  /* Label tampil sebuah wilayah pada kepala kelompok & lencana kartu:
     anggota tanpa wilayah tampil sebagai 'Tanpa Wilayah'. */
  function labelKelompokWilayah(area){return area==='Belum dipilih'?'Tanpa Wilayah':area}
  /* Kartu ringkas: HANYA foto dan nama — kota, nomor telepon,
     lencana wilayah, dan tombol Edit/Hapus TIDAK tampil di muka kartu
     (pengeditan & hapus tetap ada di halaman detail anggota; wilayah
     anggota jelas dari judul kelompok di atas grid).
     Foto MEMENUHI seluruh kartu (full-bleed); nama melayang di bagian
     bawah foto di dalam .member-tile-overlay yang bergradasi gelap
     supaya teks tetap terbaca. Anggota tanpa foto: bidang huruf
     awalnya juga memenuhi kartu, tetapi POLOS RATA tanpa gradasi
     (kelas member-card-tanpa-foto) dan namanya ditulis gelap di
     atas bidang polos itu.
     Seluruh badan kartu bisa diklik untuk membuka kartu ID anggota. */
  function memberTile(member){
    const area=memberRegion(member);
    return h('article',{class:member.foto?'member-card':'member-card member-card-tanpa-foto',style:'--region-color:'+regionColor(area),title:'Lihat kartu ID '+(member.nama||'anggota'),onclick:()=>{
        openMember(member,'members');
      }},
      member.foto?h('img',{class:'member-avatar',...memberMediaAttributes(member.foto,'src'),alt:'Foto '+(member.nama||'anggota')}):h('div',{class:'member-avatar member-avatar-placeholder'},h('span',{class:'member-tile-initial','aria-hidden':'true'},(member.nama||'?').trim().slice(0,1).toUpperCase())),
      h('div',{class:'member-tile-overlay'},
        h('b',{class:'member-tile-name'},(member.nama||'Nama belum diisi').toUpperCase())));
  }
  /* Baris untuk tampilan 'Daftar nama': nomor urut + teks nama saja —
     tanpa foto, tanpa kartu, dan TANPA tulisan wilayah (wilayahnya
     sudah jelas dari judul kelompok di atas daftar). Nomor urut mulai
     dari 1 pada tiap kelompok wilayah. Seluruh baris bisa diketuk
     untuk membuka kartu ID anggota, sama seperti ubin pada tampilan
     Grid. */
  function memberRow(member,nomor){
    return h('button',{type:'button',class:'member-name-row',title:'Lihat kartu ID '+(member.nama||'anggota'),onclick:()=>{
        openMember(member,'members');
      }},
      h('span',{class:'member-name-row-no','aria-hidden':'true'},nomor+'.'),
      h('span',{class:'member-name-row-name'},(member.nama||'Nama belum diisi').toUpperCase()));
  }
  function draw(){
    const query=(S.memberQuery||'').trim().toLowerCase();
    /* Daftar ini hanya anggota AKTIF: anggota yang sudah dipindah
       ke Alumni tidak tampil di sini lagi (lihat halaman Alumni). */
    const aktif=anggotaAktifList();
    const rows=aktif.filter(member=>
      (!query||[member.nama,member.wa,member.kota,member.wilayah,member.pref,member.kode].some(value=>String(value||'').toLowerCase().includes(query)))
    ).sort((a,b)=>(a.nama||'').localeCompare(b.nama||'','id'));
    count.textContent='Menampilkan '+rows.length+' dari '+aktif.length+' anggota aktif';
    if(!rows.length){
      list.replaceChildren(h('div',{class:'member-empty'},icon(aktif.length?'search':'users',25),h('b',{},aktif.length?'Anggota tidak ditemukan':'Belum ada data anggota'),h('p',{},aktif.length?'Coba kata kunci yang lain.':'Data anggota yang ditambahkan akan tampil di sini.')));
      return;
    }
    /* Kelompokkan hasil menurut wilayah. Urutan kelompok mengikuti
       urutan daftar wilayah aplikasi (wilayahEfektif); wilayah di luar
       daftar itu (bila ada) menyusul sesudahnya menurut abjad; kelompok
       'Tanpa Wilayah' selalu paling akhir dan hanya tampil bila berisi.
       Di dalam kelompok, anggota tetap urut nama A–Z (rows sudah urut). */
    const buckets=new Map();
    rows.forEach(member=>{
      const area=memberRegion(member);
      if(!buckets.has(area))buckets.set(area,[]);
      buckets.get(area).push(member);
    });
    const urutanDikenal=wilayahEfektif().map(([name])=>name).filter(name=>buckets.has(name));
    const urutanLain=[...buckets.keys()].filter(name=>name!=='Belum dipilih'&&!urutanDikenal.includes(name)).sort((a,b)=>a.localeCompare(b,'id'));
    const urutan=[...urutanDikenal,...urutanLain];
    if(buckets.has('Belum dipilih'))urutan.push('Belum dipilih');
    list.replaceChildren(...urutan.map(area=>{
      const members=buckets.get(area),label=labelKelompokWilayah(area);
      return h('section',{class:'member-group',style:'--region-color:'+regionColor(area),'data-member-region':label},
        h('div',{class:'member-group-head'},
          h('span',{class:'member-group-dot','aria-hidden':'true'}),
          h('h2',{class:'member-group-title'},label),
          h('span',{class:'member-group-count'},members.length+' anggota')),
        viewMode==='nama'
          ?h('div',{class:'member-name-list'},...members.map((member,i)=>memberRow(member,i+1)))
          :h('div',{class:'member-grid'},...members.map(memberTile)));
    }));
  }
  search.oninput=()=>{S.memberQuery=search.value;draw()};
  /* Saklar pilihan tampilan di bilah alat, di samping kotak pencarian:
     dua tombol bersebelahan, yang aktif menyala. Berpindah tampilan
     menggambar ulang daftar dengan pengelompokan & pencarian yang sama. */
  const btnGrid=h('button',{type:'button',class:'member-view-btn'},icon('grid',16),h('span',{},'Grid'));
  const btnNama=h('button',{type:'button',class:'member-view-btn'},icon('list',16),h('span',{},'Daftar nama'));
  function segarkanToggle(){
    btnGrid.classList.toggle('aktif',viewMode==='grid');
    btnNama.classList.toggle('aktif',viewMode==='nama');
    btnGrid.setAttribute('aria-pressed',String(viewMode==='grid'));
    btnNama.setAttribute('aria-pressed',String(viewMode==='nama'));
  }
  btnGrid.onclick=()=>{if(viewMode!=='grid'){viewMode='grid';simpanViewMode();segarkanToggle();draw()}};
  btnNama.onclick=()=>{if(viewMode!=='nama'){viewMode='nama';simpanViewMode();segarkanToggle();draw()}};
  const viewToggle=h('div',{class:'member-view-toggle',role:'group','aria-label':'Pilihan tampilan daftar anggota'},btnGrid,btnNama);
  segarkanToggle();
  draw();
  if(fokusWilayah){
    /* Datang dari kartu wilayah di Home: gulir ke kelompok wilayah itu
       (kelompoknya mungkin tidak tampil bila sedang ada pencarian —
       dalam hal itu tidak ada yang digulir). */
    setTimeout(()=>{
      const target=[...list.querySelectorAll('.member-group')].find(group=>group.getAttribute('data-member-region')===fokusWilayah);
      if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
    },120);
  }
  return [
    h('div',{class:'member-page-heading'},h('div',{},h('p',{class:'member-eyebrow'},'KOMUNITAS SHIKOKU FAMILY'),h('h1',{},'Daftar Anggota')),
      S.admin&&h('button',{class:'btn',onclick:()=>{S.form={};S.detail=null;S.detailOrigin=null;S.detailReturnView=null;S.formPinAlamatHasil='';render()}},'+ Tambah Anggota')),
    guard(),
    S.detail&&detailCard(),
    h('div',{class:'member-toolbar'},search,viewToggle),
    count,list
  ];
}
/* ===== Halaman Alumni =====
   Daftar anggota yang sudah dipindahkan ke alumni dari Kartu ID
   mereka (tombol Pindah, khusus Pengurus & Admin Utama). Tiap kartu
   menampilkan foto, nama, wilayah asal (wilayah saat dipindahkan),
   dan keterangan alumni-nya: 'Pulang' atau 'Pindah kelompok'
   (yang terakhir menyertakan nama kelompok tujuannya, mis.
   'Pindah kelompok — <nama kelompok>'), lengkap dengan tanggal
   dipindahkannya bila tercatat. Seluruh
   kartu bisa diketuk untuk membuka Kartu ID lengkap alumni itu
   (detailCard, sama seperti kartu anggota aktif — lewat
   openMember(member,'alumni') asal Alumni dicatat, jadi tombol
   Kembali pada kartu mengembalikan ke halaman ini); di Kartu ID
   itu bagian 'Status Alumni' ikut tampil dengan keterangan,
   wilayah asal, dan tanggal menjadi alumninya. Kartu ID alumni
   juga punya tombol Pindah (khusus Pengurus & Admin Utama):
   panelnya mengembalikan alumni itu menjadi anggota aktif
   dengan memilih wilayah tujuan — status alumninya terhapus. */
function vAlumni(){
  const search=h('input',{type:'search',placeholder:'Cari nama alumni atau wilayah asal'});
  search.value=S.alumniQuery||'';
  const ketSel=h('select',{'aria-label':'Saring keterangan alumni'},
    h('option',{value:''},'Semua keterangan'),
    h('option',{value:'Pulang'},'Pulang'),
    h('option',{value:'Pindah kelompok'},'Pindah kelompok'));
  ketSel.value=S.alumniFilterKet||'';
  const count=h('p',{class:'member-results-count'}),list=h('div',{class:'alumni-list'});
  function alumniCard(member){
    const asal=alumniWilayahAsal(member),ket=alumniKeterangan(member),ketLabel=alumniKeteranganLabel(member);
    const tanggal=String(member.alumniTanggal||'').trim();
    const tanggalLabel=tanggal?(()=>{const d=new Date(tanggal+'T00:00:00');return isNaN(d)?'':d.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})})():'';
    return h('article',{class:'member-card alumni-card',style:'--region-color:'+regionColor(asal==='Tanpa Wilayah'?'Belum dipilih':asal),title:'Lihat kartu ID '+(member.nama||'alumni'),onclick:()=>{
        openMember(member,'alumni');
      }},
      member.foto?h('img',{class:'member-avatar',...memberMediaAttributes(member.foto,'src'),alt:'Foto '+(member.nama||'alumni')}):h('div',{class:'member-avatar member-avatar-placeholder'},(member.nama||'?').trim().slice(0,1).toUpperCase()),
      h('div',{class:'alumni-card-info'},
        h('b',{class:'alumni-name'},(member.nama||'Nama belum diisi').toUpperCase()),
        h('small',{},'Wilayah asal: '+asal),
        h('div',{class:'alumni-badges'},
          ket?h('span',{class:'alumni-ket-badge '+(ket==='Pulang'?'ket-pulang':'ket-pindah')},ketLabel):null,
          tanggalLabel?h('span',{class:'alumni-date'},tanggalLabel):null)));
  }
  function draw(){
    const query=(S.alumniQuery||'').trim().toLowerCase();
    const semua=alumniList();
    const rows=semua.filter(member=>
      (!S.alumniFilterKet||alumniKeterangan(member)===S.alumniFilterKet)&&
      (!query||[member.nama,alumniWilayahAsal(member),alumniKeterangan(member),alumniKelompokTujuan(member)].some(value=>String(value||'').toLowerCase().includes(query)))
    ).sort((a,b)=>((b.alumniAt||b.at||0)-(a.alumniAt||a.at||0))||(a.nama||'').localeCompare(b.nama||'','id'));
    const jmlPulang=semua.filter(member=>alumniKeterangan(member)==='Pulang').length;
    const jmlPindah=semua.length-jmlPulang;
    count.textContent=semua.length?('Menampilkan '+rows.length+' dari '+semua.length+' alumni · '+jmlPulang+' Pulang · '+jmlPindah+' Pindah kelompok'):'';
    if(!rows.length){
      list.replaceChildren(h('div',{class:'member-empty'},icon(semua.length?'search':'graduation',25),h('b',{},semua.length?'Alumni tidak ditemukan':'Belum ada alumni'),h('p',{},semua.length?'Coba kata kunci atau keterangan yang lain.':'Anggota yang dipindahkan ke alumni dari Kartu ID-nya akan tampil di sini.')));
      return;
    }
    list.replaceChildren(...rows.map(alumniCard));
  }
  search.oninput=()=>{S.alumniQuery=search.value;draw()};
  ketSel.onchange=()=>{S.alumniFilterKet=ketSel.value;draw()};
  draw();
  return [
    h('div',{class:'member-page-heading'},h('div',{},h('p',{class:'member-eyebrow'},'KOMUNITAS SHIKOKU FAMILY'),h('h1',{},'Alumni'))),
    guard(),
    S.detail&&detailCard(),
    h('div',{class:'member-toolbar'},search,h('div',{class:'member-filters'},ketSel)),
    count,list
  ];
}
/* Umur dihitung dari tanggal lahir setiap kali ditampilkan, jadi bertambah sendiri tepat pada hari ulang tahun */
function memberAge(member){
  const match=String(member?.lahir||'').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(!match)return null;
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const birth=new Date(year,month-1,day);
  if(birth.getFullYear()!==year||birth.getMonth()!==month-1||birth.getDate()!==day)return null;
  const now=new Date();
  let age=now.getFullYear()-year;
  if(now.getMonth()<month-1||(now.getMonth()===month-1&&now.getDate()<day))age--;
  return age>=0?age:null;
}
function memberCode(member){
  return String(member.kode||'MEM-'+String(member.id||'00000').replace(/\D/g,'').slice(-5).padStart(5,'0'));
}
function memberQrValue(member){
  return String(member?.id||'').trim();
}
function hydrateMemberQrCodes(){
  const images=document.querySelectorAll('#app [data-member-qr]');
  images.forEach(image=>{
    const status=image.parentElement?.querySelector('[data-member-qr-status]');
    if(image.getAttribute('data-qr-ready')==='true')return;
    if(typeof window.qrcode!=='function'){
      if(status)status.textContent='Pembuat QR belum dimuat. Periksa koneksi lalu muat ulang aplikasi.';
      return;
    }
    try{
      const code=window.qrcode(0,'M');
      code.addData(image.getAttribute('data-member-qr'));
      code.make();
      image.src=code.createDataURL(6,4);
      image.setAttribute('data-qr-ready','true');
      if(status)status.textContent='Pindai QR ini untuk membaca ID anggota.';
    }catch(error){
      console.error('Gagal membuat QR anggota:',error);
      if(status)status.textContent='QR gagal dibuat: '+(error.message||'muat ulang aplikasi.');
    }
  });
}
/* ===== Panel PINDAH anggota (dibuka tombol Pindah di Kartu ID) =====
   Hanya untuk Pengurus & Admin Utama (S.admin).
   Untuk anggota AKTIF ada dua pilihan:
   1) 'Pindah Wilayah' — pilih wilayah tujuan dari daftar wilayah
      yang berlaku sekarang (wilayahEfektif, sama seperti dropdown
      formulir anggota); hanya field wilayah anggota yang berubah,
      anggota tetap aktif.
   2) 'Pindah ke Alumni' — pengelola wajib memilih keterangan
      'Pulang' atau 'Pindah kelompok'; anggota ditandai alumni
      (lihat isAlumni di member-utils.js), hilang dari daftar
      anggota aktif, dan tampil di halaman Alumni. Bila keterangan
      yang dipilih 'Pindah kelompok', tampil satu kolom kelompok
      tujuan (combobox alumniPilihKelompokTujuan): pengelola bisa
      MEMILIH nama kelompok yang sudah pernah dipakai alumni lain
      atau MENGETIK nama kelompok baru; nama itu tersimpan pada
      dokumen anggota sebagai alumniKelompokTujuan dan tampil
      menyertai keterangan di kartu Alumni & Kartu ID. Untuk
      'Pulang' kolom itu tidak tampil dan nilainya selalu kosong.
   Untuk ALUMNI panelnya berbeda: 'Kembalikan ke Anggota Aktif' —
   pengelola memilih wilayah tujuan (semua wilayah berlaku,
   termasuk wilayah asalnya), status alumninya dihapus
   (alumni/keterangan/kelompok tujuan/wilayah asal/tanggal
   dikosongkan), dan ia kembali tampil di daftar anggota aktif
   wilayah tersebut. Pindah Wilayah juga membersihkan kelompok
   tujuan alumni, untuk berjaga bila datanya masih menyisakannya.
   Panel memakai pola aplikasi: lapisan confirm-overlay, mengetuk
   bidang di luar kotak menutupnya, tanpa tombol X.
   Keadaan panel: S.memberMove = {id, tahap:'pilih'|'wilayah'|
   'alumni'|'aktifkan', keterangan, kelompokTujuan}. */
/* ===== Pemilih kelompok tujuan alumni: combobox pilih-atau-ketik =====
   Pola yang sama dengan pemilih petugas piket & pemegang dapukan:
   satu field teks; mengetik menyaring daftar saran melayang di
   bawah field, menyentuh field menampilkan seluruh daftar. Sumber
   saran = nama kelompok tujuan yang sudah pernah dipakai alumni
   lain (alumniKelompokTujuanList di member-utils.js, diambil segar
   setiap daftar dibuka). Nama BOLEH diketik baru: teks yang tidak
   ada di daftar tetap menjadi nilai (baris 'Pakai nama baru …'
   menawarkannya secara eksplisit) dan ikut tersimpan sebagai
   kelompok tujuan alumni ini — sesudah tersimpan, nama itu
   otomatis ditawarkan untuk alumni berikutnya. Daftar menutup
   saat memilih saran atau menyentuh bidang di luar (tanpa tombol
   X). Nilai komponen (.value) = teks nama kelompok saat ini. */
function alumniPilihKelompokTujuan(nilaiAwal,onChange){
  let nilai=String(nilaiAwal||'');
  let terpancang=nilai;
  const norm=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
  let sorot=-1;
  let barisPilihan=[];
  const input=h('input',{type:'text',placeholder:'Ketik atau pilih nama kelompok…',autocomplete:'off',maxlength:'80',role:'combobox','aria-expanded':'false','aria-autocomplete':'list','aria-label':'Kelompok tujuan'});
  input.value=nilai;
  const daftarEl=h('div',{class:'anggota-saran',role:'listbox'});
  daftarEl.style.display='none';
  const wadah=h('div',{class:'anggota-picker alumni-kelompok-picker'},input,daftarEl);
  const beritahu=()=>{if(typeof onChange==='function')onChange(nilai)};
  const tutup=()=>{
    daftarEl.style.display='none';
    daftarEl.replaceChildren();
    sorot=-1;barisPilihan=[];
    input.setAttribute('aria-expanded','false');
  };
  const pilih=nama=>{
    nilai=String(nama||'').trim();
    terpancang=nilai;
    input.value=nilai;
    tutup();
    beritahu();
  };
  const buka=()=>{
    const daftar=alumniKelompokTujuanList();
    const teks=input.value;
    /* Isi field yang masih sama persis dengan nama terpancang
       (baru disentuh) dianggap belum mengetik: tampilkan daftar
       lengkap. Selain itu saring menurut ketikan saat ini. */
    const q=norm(teks)===norm(terpancang)?'':norm(teks);
    const cocok=daftar.filter(nama=>!q||norm(nama).includes(q));
    barisPilihan=[];sorot=-1;
    const anak=[];
    cocok.forEach(nama=>{
      const baris=h('div',{class:'anggota-opt',role:'option'},
        h('span',{class:'anggota-opt-info'},h('b',{},nama),h('small',{},'Kelompok tujuan yang sudah pernah dipakai')));
      baris.addEventListener('pointerdown',ev=>{ev.preventDefault();pilih(nama)});
      barisPilihan.push({el:baris,nama});
      anak.push(baris);
    });
    const ketikan=teks.trim();
    const persis=ketikan&&daftar.some(nama=>norm(nama)===norm(ketikan));
    if(ketikan&&!persis){
      const barisBaru=h('div',{class:'anggota-opt anggota-opt-manual',role:'option'},
        h('span',{class:'anggota-opt-info'},h('b',{},'Pakai nama baru: “'+ketikan+'”'),h('small',{},'Nama kelompok baru — tersimpan dan ditawarkan lagi berikutnya')));
      barisBaru.addEventListener('pointerdown',ev=>{ev.preventDefault();pilih(ketikan)});
      barisPilihan.push({el:barisBaru,nama:ketikan});
      anak.push(barisBaru);
    }
    if(!anak.length)anak.push(h('div',{class:'anggota-opt anggota-opt-note'},'Belum ada nama kelompok tersimpan. Ketik nama kelompok baru.'));
    daftarEl.replaceChildren(...anak);
    daftarEl.style.display='block';
    input.setAttribute('aria-expanded','true');
  };
  input.addEventListener('focus',buka);
  input.addEventListener('input',()=>{
    nilai=input.value;
    beritahu();
    buka();
  });
  input.addEventListener('keydown',ev=>{
    if(daftarEl.style.display==='none'){
      if(ev.key==='ArrowDown'){ev.preventDefault();buka()}
      return;
    }
    if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){
      ev.preventDefault();
      if(!barisPilihan.length)return;
      sorot=ev.key==='ArrowDown'?(sorot+1)%barisPilihan.length:(sorot-1+barisPilihan.length)%barisPilihan.length;
      barisPilihan.forEach((b,i)=>b.el.classList.toggle('on',i===sorot));
      barisPilihan[sorot].el.scrollIntoView({block:'nearest'});
    }else if(ev.key==='Enter'){
      if(sorot>=0&&barisPilihan[sorot]){ev.preventDefault();pilih(barisPilihan[sorot].nama)}
    }else if(ev.key==='Escape'){
      tutup();
    }
  });
  input.addEventListener('blur',()=>{setTimeout(()=>{if(document.activeElement!==input)tutup()},150)});
  /* Sentuhan di luar field/daftar menutup daftar saran (tanpa tombol X) */
  const onDocPointer=ev=>{
    if(!wadah.isConnected){document.removeEventListener('pointerdown',onDocPointer,true);return}
    if(!wadah.contains(ev.target))tutup();
  };
  document.addEventListener('pointerdown',onDocPointer,true);
  Object.defineProperty(wadah,'value',{get:()=>nilai,set:v=>pilih(v||'')});
  return wadah;
}
function pindahAnggotaDialog(){
  const mv=S.memberMove;
  if(!mv)return null;
  if(!S.admin){S.memberMove=null;return null}
  const member=(S.members||[]).find(m=>String(m.id)===String(mv.id));
  if(!member){S.memberMove=null;return null}
  const tutup=()=>{S.memberMove=null;render()};
  const wilayahSekarang=memberRegion(member);
  const nama=member.nama||'Anggota';
  let isi=null;
  if(isAlumni(member)){
    const ketAlumni=alumniKeteranganLabel(member);
    const asalAlumni=alumniWilayahAsal(member);
    const tujuanSemua=wilayahEfektif().map(([name])=>name);
    let pilihanAktif='';
    const selAktif=h('select',{'aria-label':'Wilayah tujuan'},
      h('option',{value:''},'Pilih wilayah tujuan'),
      ...tujuanSemua.map(name=>h('option',{value:name},name)));
    selAktif.onchange=()=>{pilihanAktif=selAktif.value};
    isi=[
      h('b',{class:'confirm-title'},'Kembalikan ke Anggota Aktif'),
      h('p',{class:'confirm-text'},nama+' saat ini tercatat sebagai alumni'+(ketAlumni?' ('+ketAlumni+')':'')+(asalAlumni&&asalAlumni!=='Tanpa Wilayah'?' dari wilayah '+asalAlumni:'')+'. Pilih wilayah tujuan — status alumninya akan dihapus dan ia kembali tampil sebagai anggota aktif di wilayah tersebut.'),
      h('label',{class:'lb'},'Wilayah tujuan',selAktif),
      h('div',{class:'fl confirm-actions'},
        h('button',{type:'button',class:'btn s',onclick:tutup},'Batal'),
        h('button',{type:'button',class:'btn',onclick:async()=>{
          const target=pilihanAktif||selAktif.value;
          if(!target){alert('Pilih wilayah tujuan terlebih dahulu.');return}
          try{
            const patch={wilayah:target.toUpperCase(),alumni:false,alumniKeterangan:'',alumniKelompokTujuan:'',alumniWilayahAsal:'',alumniTanggal:'',alumniAt:0,status_keanggotaan:''};
            await S.db.collection('members').doc(member.id).update(patch);
            Object.assign(member,patch);
            if(S.detail&&String(S.detail.id)===String(member.id))S.detail={...S.detail,...patch};
            S.memberMove=null;
            go('members');
          }catch(e){console.error(e);alert('Gagal mengembalikan alumni ke anggota aktif: '+(e.message||'periksa koneksi'))}
        }},'Kembalikan ke Anggota Aktif'))
    ];
  }else if(mv.tahap==='wilayah'){
    const tujuan=wilayahEfektif().map(([name])=>name).filter(name=>name.toLowerCase()!==wilayahSekarang.toLowerCase());
    let pilihan='';
    const sel=h('select',{'aria-label':'Wilayah tujuan'},
      h('option',{value:''},'Pilih wilayah tujuan'),
      ...tujuan.map(name=>h('option',{value:name},name)));
    sel.onchange=()=>{pilihan=sel.value};
    isi=[
      h('b',{class:'confirm-title'},'Pindah Wilayah'),
      h('p',{class:'confirm-text'},nama+' saat ini di wilayah '+wilayahSekarang+'. Pilih wilayah tujuan — anggota tetap aktif, hanya wilayahnya yang berubah.'),
      h('label',{class:'lb'},'Wilayah tujuan',sel),
      h('div',{class:'fl confirm-actions'},
        h('button',{type:'button',class:'btn s',onclick:()=>{mv.tahap='pilih';render()}},'← Kembali'),
        h('button',{type:'button',class:'btn s',onclick:tutup},'Batal'),
        h('button',{type:'button',class:'btn',onclick:async()=>{
          const target=pilihan||sel.value;
          if(!target){alert('Pilih wilayah tujuan terlebih dahulu.');return}
          try{
            await S.db.collection('members').doc(member.id).update({wilayah:target.toUpperCase(),alumniKelompokTujuan:''});
            if(S.detail&&String(S.detail.id)===String(member.id))S.detail={...S.detail,wilayah:target.toUpperCase(),alumniKelompokTujuan:''};
            S.memberMove=null;render();
          }catch(e){console.error(e);alert('Gagal memindahkan anggota: '+(e.message||'periksa koneksi'))}
        }},'Pindahkan'))
    ];
  }else if(mv.tahap==='alumni'){
    /* Kolom kelompok tujuan HANYA tampil bila keterangan terpilih
       'Pindah kelompok'; nilainya hidup di mv.kelompokTujuan (diperbarui
       combobox tanpa menggambar ulang panel, supaya fokus ketik tidak
       hilang) dan dibaca dari combobox saat tombol simpan ditekan. */
    const pickerKelompok=mv.keterangan==='Pindah kelompok'
      ?alumniPilihKelompokTujuan(mv.kelompokTujuan||'',v=>{mv.kelompokTujuan=v})
      :null;
    isi=[
      h('b',{class:'confirm-title'},'Pindah ke Alumni'),
      h('p',{class:'confirm-text'},nama+' (wilayah '+wilayahSekarang+') akan berhenti tampil di daftar anggota aktif dan tercatat di halaman Alumni. Pilih keterangannya:'),
      h('div',{class:'role-opts'},
        h('button',{type:'button',class:'role-opt'+(mv.keterangan==='Pulang'?' on':''),onclick:()=>{mv.keterangan='Pulang';render()}},h('b',{},'Pulang'),h('small',{},'Pulang ke Indonesia — selesai tinggal di Jepang.')),
        h('button',{type:'button',class:'role-opt'+(mv.keterangan==='Pindah kelompok'?' on':''),onclick:()=>{mv.keterangan='Pindah kelompok';if(mv.kelompokTujuan==null)mv.kelompokTujuan='';render()}},h('b',{},'Pindah kelompok'),h('small',{},'Pindah ke kelompok atau komunitas lain.'))),
      ...(pickerKelompok?[
        h('label',{class:'lb'},'Kelompok tujuan',pickerKelompok),
        h('p',{class:'confirm-text alumni-kelompok-hint'},'Pilih nama kelompok yang sudah pernah dipakai, atau ketik nama kelompok baru — nama itu tersimpan sebagai kelompok tujuan alumni ini.')
      ]:[]),
      h('div',{class:'fl confirm-actions'},
        h('button',{type:'button',class:'btn s',onclick:()=>{mv.tahap='pilih';render()}},'← Kembali'),
        h('button',{type:'button',class:'btn s',onclick:tutup},'Batal'),
        h('button',{type:'button',class:'btn',onclick:async()=>{
          const ket=mv.keterangan;
          if(ket!=='Pulang'&&ket!=='Pindah kelompok'){alert('Pilih keterangan terlebih dahulu: Pulang atau Pindah kelompok.');return}
          const tujuan=ket==='Pindah kelompok'?String((pickerKelompok?pickerKelompok.value:'')||mv.kelompokTujuan||'').trim():'';
          if(ket==='Pindah kelompok'&&!tujuan){alert('Pilih atau ketik nama kelompok tujuan terlebih dahulu.');return}
          const kini=new Date();
          const tanggal=[kini.getFullYear(),String(kini.getMonth()+1).padStart(2,'0'),String(kini.getDate()).padStart(2,'0')].join('-');
          try{
            await S.db.collection('members').doc(member.id).update({alumni:true,alumniKeterangan:ket,alumniKelompokTujuan:tujuan,alumniWilayahAsal:wilayahSekarang==='Belum dipilih'?'':wilayahSekarang,alumniTanggal:tanggal,alumniAt:Date.now()});
            S.memberMove=null;
            go('alumni');
          }catch(e){console.error(e);alert('Gagal memindahkan anggota ke alumni: '+(e.message||'periksa koneksi'))}
        }},'Pindah ke Alumni'))
    ];
  }else{
    isi=[
      h('b',{class:'confirm-title'},'Pindahkan Anggota'),
      h('p',{class:'confirm-text'},nama+' · wilayah '+wilayahSekarang),
      h('div',{class:'role-opts'},
        h('button',{type:'button',class:'role-opt',onclick:()=>{mv.tahap='wilayah';render()}},h('b',{},'Pindah Wilayah'),h('small',{},'Pindahkan ke wilayah lain — anggota tetap aktif.')),
        h('button',{type:'button',class:'role-opt',onclick:()=>{mv.tahap='alumni';mv.keterangan=mv.keterangan||'';if(mv.kelompokTujuan==null)mv.kelompokTujuan='';render()}},h('b',{},'Pindah ke Alumni'),h('small',{},'Catat sebagai alumni dengan keterangan Pulang atau Pindah kelompok.'))),
      h('div',{class:'fl confirm-actions'},
        h('button',{type:'button',class:'btn s',onclick:tutup},'Batal'))
    ];
  }
  return h('div',{class:'confirm-overlay',onclick:tutup},
    h('div',{class:'card confirm-card pindah-card',onclick:ev=>ev.stopPropagation()},...isi));
}
/* ===== Panel HAPUS anggota (dibuka tombol Hapus di Kartu ID) =====
   Hanya untuk Pengurus & Admin Utama (S.admin). Menghapus dokumen
   anggota itu dari koleksi 'members' secara PERMANEN: anggota hilang
   dari daftar anggota aktif maupun dari halaman Alumni. Yang dihapus
   hanya DATA anggotanya — akun masuk (login) orangnya TIDAK ikut
   dihapus. Karena permanen, panel ini wajib konfirmasi dulu dan
   menyebut nama anggota sebelum penghapusan benar-benar berjalan.
   Berlaku untuk anggota aktif maupun alumni.
   Panel memakai pola aplikasi: lapisan confirm-overlay, mengetuk
   bidang di luar kotak menutupnya, tanpa tombol X.
   Keadaan panel: S.memberDelete = {id}. */
function hapusAnggotaDialog(){
  const hd=S.memberDelete;
  if(!hd)return null;
  if(!S.admin){S.memberDelete=null;return null}
  const member=(S.members||[]).find(m=>String(m.id)===String(hd.id));
  if(!member){S.memberDelete=null;return null}
  const tutup=()=>{S.memberDelete=null;render()};
  const nama=member.nama||'Anggota';
  const status=isAlumni(member)?('alumni'+(alumniKeteranganLabel(member)?' — '+alumniKeteranganLabel(member):'')):('anggota aktif wilayah '+memberRegion(member));
  return h('div',{class:'confirm-overlay',onclick:tutup},
    h('div',{class:'card confirm-card',onclick:ev=>ev.stopPropagation()},
      h('b',{class:'confirm-title'},'Hapus Anggota'),
      h('p',{class:'confirm-text'},'Hapus data '+nama+' ('+status+') secara permanen? Data anggota ini akan hilang dari daftar anggota dan halaman Alumni dan tidak bisa dikembalikan. Akun masuk '+nama+' tidak ikut dihapus.'),
      h('div',{class:'fl confirm-actions'},
        h('button',{type:'button',class:'btn s',onclick:tutup},'Batal'),
        h('button',{type:'button',class:'btn btn-danger',onclick:async()=>{
          try{
            await S.db.collection('members').doc(member.id).delete();
            S.members=(S.members||[]).filter(m=>String(m.id)!==String(member.id));
            S.memberDelete=null;
            kembaliDariDetailAnggota();
          }catch(e){console.error(e);alert('Gagal menghapus anggota: '+(e.message||'periksa koneksi'))}
        }},icon('trash',15),h('span',{},'Hapus permanen')))));
}
function detailCard(){
  const member=S.detail,area=memberRegion(member),code=memberCode(member);
  /* Baris 'Posisi pin di peta': isi field-nya TIDAK ditampilkan di sini.
     Sebagai gantinya, bila anggota sudah punya posisi (pin manual atau
     hasil geocoding alamatnya), tampil satu link 'Lihat Posisi di Peta'
     yang membuka halaman Peta & Wilayah terpusat pada pin anggota itu
     dengan popup-nya terbuka. Tanpa posisi, barisnya tidak tampil. */
  const posisiPinDetail=(typeof posisiPinAnggota==='function')?posisiPinAnggota(member):null;
  const linkPosisiPinDetail=posisiPinDetail?h('a',{class:'member-contact-link pin-lihat-link',href:'#',onclick:ev=>{ev.preventDefault();if(typeof bukaPosisiPinDiPeta==='function')bukaPosisiPinDiPeta(member)}},'Lihat Posisi di Peta'):null;
  const sections=[
    ['Identitas & Keanggotaan',[['Nama lengkap',member.nama],['Nomor HP / WhatsApp',member.wa],['Jenis kelamin',member.kelamin],['Tanggal lahir',member.lahir],['Umur',memberAge(member)===null?'-':memberAge(member)+' tahun'],['Peran',member.peran||'Anggota'],['Pernikahan',member.nikah],['MT',member.mt],['Email',member.email],['Instagram',member.instagram],['Facebook',member.facebook]]],
    ['Kontak & Keluarga',[['Nama pengurus daerah',member.pengurus],['Nomor HP pengurus daerah',member.hp_pengurus],['Nama orang tua',member.ortu],['Nomor HP orang tua',member.hp_ortu]]],
    ['Alamat Indonesia',[['Kelompok',member.kelompok],['Desa',member.desa],['Daerah',member.daerah],['Alamat Indonesia',member.alamat_id]]],
    ['Alamat & Pekerjaan di Jepang',[['Kode pos',member.kodepos],['Alamat',member.alamat_jp],['Stasiun',member.stasiun],['Status visa',member.tinggal],['Bidang pekerjaan',member.bidang],['Perusahaan',member.perusahaan],['Posisi pin di peta',linkPosisiPinDetail]]],
    ['Catatan',[['Catatan',member.catatan]]]
  ];
  /* Alumni yang kartunya dibuka (mis. dari Peta): status alumninya
     ikut ditampilkan di kartu, lengkap dengan keterangan (untuk
     'Pindah kelompok' menyertakan nama kelompok tujuannya) &
     wilayah asalnya. */
  if(isAlumni(member))sections.push(['Status Alumni',[['Keterangan',alumniKeteranganLabel(member)],['Wilayah asal',alumniWilayahAsal(member)],['Tanggal menjadi alumni',member.alumniTanggal]]]);
  const qrValue=memberQrValue(member);
  return h('section',{class:'member-profile-page',style:'--region-color:'+regionColor(area)},
    /* Bilah atas kartu kini hanya berisi tombol Kembali. Semua tombol
       aksi (Pindah, Hapus, Edit — khusus Pengurus & Admin Utama) sudah
       dipindah ke baris aksi di bagian bawah kartu (.member-detail-actions)
       supaya tampilan atas kartu lebih rapi. */
    h('div',{class:'member-profile-toolbar'},h('button',{class:'btn s',onclick:()=>kembaliDariDetailAnggota()},'← Kembali')),
    h('article',{class:'member-id-card'},
      h('div',{class:'member-id-banner'},h('span',{},'SHIKOKU FAMILY'),h('span',{class:'member-region-tag'},area)),
      h('div',{class:'member-id-main'},
        member.foto?h('div',{class:'member-id-photo-frame',title:'Klik untuk memperbesar foto',onclick:()=>{S.idPhoto=member.foto;render()}},h('img',{class:'member-id-photo member-id-photo-zoom','data-face-frame':'1',...(typeof kunciWajahDariNilai==='function'&&kunciWajahDariNilai(member.foto)?{'data-face-key':kunciWajahDariNilai(member.foto)}:{}),...memberMediaAttributes(member.foto,'src'),alt:'Foto '+(member.nama||'anggota')})):h('div',{class:'member-id-photo member-avatar-placeholder'},(member.nama||'?').trim().slice(0,1).toUpperCase()),
        h('div',{class:'member-id-info'},h('small',{},'KARTU ANGGOTA'),h('h1',{},(member.nama||'Nama belum diisi').toUpperCase()),member.wa&&h('p',{class:'member-id-phone'},icon('phone',14),h('span',{},member.wa)),h('b',{},code.toUpperCase()),h('p',{},[member.kota,member.pref].filter(Boolean).join(' · ').toUpperCase()||area.toUpperCase()))),
      h('div',{class:'member-id-barcode'},h('b',{class:'member-barcode-label'},'QR CODE ABSENSI'),qrValue?h('img',{class:'member-qr-code','data-member-qr':qrValue,alt:'QR code untuk ID anggota'}):h('p',{class:'member-barcode-help'},'ID anggota belum tersedia.'),h('small',{class:'member-barcode-help','data-member-qr-status':'true'},qrValue?'Membuat QR code...':'QR code akan tersedia setelah ID anggota tersimpan.'))),
    ...sections.filter(([,rows])=>rows.some(([,value])=>value)).map(([title,rows])=>h('section',{class:'member-detail-section'},h('h3',{},title.toUpperCase()),h('div',{class:'member-detail-grid'},...rows.filter(([,value])=>value).map(([label,value])=>h('div',{class:'member-detail-item'},h('small',{},label.toUpperCase()),h('span',{},label==='Posisi pin di peta'?value:memberValue(label==='Nomor HP / WhatsApp'?'wa':label==='Nomor HP pengurus daerah'?'hp_pengurus':label==='Nomor HP orang tua'?'hp_ortu':label.toLowerCase(),value))))))),
    (member.surat||[]).length>0&&h('section',{class:'member-detail-section'},h('h3',{},'Foto Surat Sambung'),...(member.surat||[]).map((id,index)=>h('a',{class:'member-file-link',...memberMediaAttributes(id,'href'),target:'_blank',rel:'noopener'},icon('attachment',16),h('span',{},'Buka lampiran '+(index+1))))),
    S.admin&&h('div',{class:'member-detail-actions'},h('button',{class:'btn',onclick:()=>{S.memberMove={id:member.id,tahap:isAlumni(member)?'aktifkan':'pilih',keterangan:'',kelompokTujuan:''};render()}},icon('move',16),h('span',{},isAlumni(member)?'Kembalikan ke anggota aktif':'Pindahkan anggota')),h('button',{class:'btn btn-danger',onclick:()=>{S.memberDelete={id:member.id};render()}},icon('trash',16),h('span',{},'Hapus anggota')),h('button',{class:'btn',onclick:()=>{S.form={...member};S.detail=null;S.idPhoto=null;S.detailOrigin=null;S.detailReturnView=null;S.view='members';S.formPinAlamatHasil='';render()}},icon('edit',16),h('span',{},'Edit data anggota'))),
    /* Penampil foto besar kartu ID: klik foto di kartu membuka lapisan ini;
       mengetuk bidang di luar foto menutupnya (tanpa tombol X, mengikuti
       pola penampil foto nota di Laporan Keuangan). */
    S.idPhoto&&h('div',{class:'fin-lightbox',onclick:()=>{S.idPhoto=null;render()}},h('img',{...memberMediaAttributes(S.idPhoto,'src'),alt:'Foto '+(member.nama||'anggota')+' ukuran besar',onclick:ev=>ev.stopPropagation()})),
    /* Panel Pindah anggota (tombol Pindah di kartu ini) */
    pindahAnggotaDialog(),
    /* Panel konfirmasi Hapus anggota (tombol Hapus di kartu ini) */
    hapusAnggotaDialog()
  );
}

function normalizeImportLabel(value){return value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function cleanMemberValue(value){return String(value||'').replace(/[()（）]/g,'').trim()}
function cleanIndonesiaPlace(value,label){
  const text=cleanMemberValue(value);
  const prefix=new RegExp('^'+label+'(?:\\s*[:：-]\\s*|\\s+)','i');
  return text.replace(prefix,'').trim();
}
function importDate(value){
  const text=String(value||'').trim();
  if(!text)return '';
  const currentYear=new Date().getFullYear();
  const buildIso=(day,month,year)=>{
    day=Number(day);month=Number(month);year=Number(year);
    if(!Number.isInteger(day)||!Number.isInteger(month)||!Number.isInteger(year))return '';
    if(day<1||day>31||month<1||month>12||year<1900||year>currentYear)return '';
    const iso=year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
    const date=new Date(iso+'T00:00:00');
    return date.getFullYear()===year&&date.getMonth()+1===month&&date.getDate()===day?iso:'';
  };
  /* Format ISO: YYYY-MM-DD (boleh di mana pun di dalam nilai) */
  const isoMatch=text.match(/(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})/);
  if(isoMatch){
    const year=Number(isoMatch[1]);let month=Number(isoMatch[2]),day=Number(isoMatch[3]);
    if((month<1||month>12)&&day>=1&&day<=12&&month>=1&&month<=31){const swap=day;day=month;month=swap}
    const result=buildIso(day,month,year);
    if(result)return result;
    /* Bila pola ISO ditemukan tapi tidak valid, jangan lanjut menebak format lain */
    if(/^\s*\d{4}\s*[-/.]/.test(text))return '';
  }
  /* Bulan sebagai nama: Indonesia lengkap + singkatan + Inggris */
  const monthNames={januari:1,jan:1,februari:2,feb:2,maret:3,mar:3,april:4,apr:4,mei:5,may:5,juni:6,jun:6,juli:7,jul:7,agustus:8,agu:8,agt:8,aug:8,september:9,sep:9,oktober:10,okt:10,oct:10,november:11,nov:11,desember:12,des:12,dec:12};
  const monthPattern=Object.keys(monthNames).sort((a,b)=>b.length-a.length).join('|');
  const namedMatch=text.match(new RegExp('(\\d{1,2})\\s*[-/. ]?\\s*('+monthPattern+')\\.?\\s*[-/. ,]?\\s*(\\d{4})','i'));
  if(namedMatch){
    const day=Number(namedMatch[1]),month=monthNames[namedMatch[2].toLowerCase()],year=Number(namedMatch[3]);
    return buildIso(day,month,year);
  }
  /* Format angka hari-bulan-tahun, dicari di mana pun di dalam nilai; pemisah -, /, ., atau spasi */
  const numericMatch=text.match(/(\d{1,2})\s*[-/. ]\s*(\d{1,2})\s*[-/. ]\s*(\d{4})/);
  if(numericMatch){
    let day=Number(numericMatch[1]),month=Number(numericMatch[2]);const year=Number(numericMatch[3]);
    if(month<1||month>12){
      /* Angka kedua tidak mungkin jadi bulan: tukar sebagai bulan-tanggal, mis. 04-20-1987 */
      if(day>=1&&day<=12&&month>=1&&month<=31){const swap=day;day=month;month=swap}
      else return '';
    }
    return buildIso(day,month,year);
  }
  return '';
}
function parseMemberPaste(text){
  const aliases=[
    [['nama lengkap'],'nama'],[['jenis kelamin'],'kelamin'],[['tgl bln thn lahir','tanggal lahir','tgl lahir','ttl','tempat tanggal lahir','tempat dan tanggal lahir','tanggal kelahiran','tgl kelahiran','lahir','dob','date of birth'],'lahir'],
    [['kelompok desa daerah di indonesia'],'wilayah_indonesia'],
    [['kelompok'],'kelompok'],[['desa','desa kelurahan'],'desa'],[['daerah'],'daerah'],
    [['no hp pengurus daerah nama','no hp pengurus daerah'],'pengurus_contact'],
    [['status lajang menikah','status lajang menikah cerai'],'nikah'],[['mt iya bukan','mt'],'mt'],
    [['mulai tinggal di jepang'],'mulai_jp'],[['alamat tinggal di jepang'],'alamat_jp'],
    [['status visa'],'tinggal'],[['no hp wa','nomor hp wa'],'wa'],[['facebook'],'facebook'],
    [['no hp orang tua nama','no hp orang tua'],'ortu_contact']
  ];
  const values={};
  let current='';
  text.split(/\r?\n/).forEach(line=>{
    const match=line.match(/^\s*(?:\d+\s*[.)]\s*)?([^:：]+?)\s*[:：]\s*(.*)$/);
    if(match){current=normalizeImportLabel(match[1]);values[current]=cleanMemberValue(match[2])}
    else if(current&&line.trim())values[current]=cleanMemberValue(values[current]+' '+line);
  });
  const data={},recognized=[];
  aliases.forEach(([labels,key])=>{
    const label=Object.keys(values).find(candidate=>labels.includes(candidate));
    if(label&&values[label]){data[key]=values[label];recognized.push(key)}
  });
  if(data.nama)data.nama=data.nama.trim();
  if(data.kelamin){
    const gender=normalizeImportLabel(data.kelamin);
    if(gender.includes('laki laki'))data.kelamin='Laki-laki';
    else if(gender.includes('perempuan'))data.kelamin='Perempuan';
  }
  if(data.lahir){const converted=importDate(data.lahir);if(converted)data.lahir=converted;else delete data.lahir}
  if(data.wilayah_indonesia){
    const [kelompok,desa,daerah]=data.wilayah_indonesia.split(',');
    if(kelompok&&!data.kelompok)data.kelompok=kelompok;
    if(desa&&!data.desa)data.desa=desa;
    if(daerah&&!data.daerah)data.daerah=daerah;
    delete data.wilayah_indonesia;
  }
  for(const key of ['kelompok','desa','daerah'])if(data[key])data[key]=cleanIndonesiaPlace(data[key],key);
  const splitContact=(value,nameKey,phoneKey)=>{
    if(!value)return;
    const matches=[...value.matchAll(/(?:\+|00)?\d[\d\s().-]*\d/g)]
      .filter(match=>match[0].replace(/\D/g,'').length>=7&&match[0].replace(/\D/g,'').length<=15)
      .sort((a,b)=>b[0].replace(/\D/g,'').length-a[0].replace(/\D/g,'').length);
    const phone=matches[0];
    if(!phone){data[nameKey]=cleanMemberValue(value);return}
    data[phoneKey]=phone[0].replace(/[()（）]/g,'').replace(/\s+/g,' ').replace(/^[\s+,:;-]+|[\s+,:;-]+$/g,'').trim();
    const name=value.slice(0,phone.index)+' '+value.slice(phone.index+phone[0].length);
    const cleanedName=cleanMemberValue(name)
      .replace(/^[\s+,:;|\-]+|[\s+,:;|\-]+$/g,'')
      .replace(/^(?:nama|name)\s*[:：-]\s*/i,'')
      .trim();
    if(cleanedName)data[nameKey]=cleanedName;
  };
  splitContact(values[normalizeImportLabel('No. Hp Pengurus Daerah + Nama')], 'pengurus','hp_pengurus');
  if(!data.pengurus&&!data.hp_pengurus)splitContact(data.pengurus_contact,'pengurus','hp_pengurus');
  splitContact(values[normalizeImportLabel('No. HP Orang Tua + Nama')], 'ortu','hp_ortu');
  if(!data.ortu&&!data.hp_ortu)splitContact(data.ortu_contact,'ortu','hp_ortu');
  delete data.pengurus_contact;delete data.ortu_contact;
  if(data.nikah){
    const status=normalizeImportLabel(data.nikah);
    if(status.includes('lajang')||status.includes('belum'))data.nikah='Belum menikah';
    else if(status.includes('menikah'))data.nikah='Menikah';
    else if(status.includes('cerai'))data.nikah='Cerai';
  }
  if(data.mt)data.mt=data.mt.trim();
  if(data.mulai_jp)data.mulai_jp=data.mulai_jp.trim();
  if(data.alamat_jp){
    const address=data.alamat_jp.trim();
    const location=inferJapanLocation(address);
    if(location){data.pref=location.pref;data.wilayah=location.wilayah;if(location.kota)data.kota=location.kota}
    data.alamat_jp=address;
  }
  if(data.tinggal){
    const visa=normalizeImportLabel(data.tinggal);
    if(visa.includes('tokutei ginou')||visa.includes('tokuteginou'))data.tinggal='Specified Skilled Worker (Tokutei Ginou)';
    else if(visa.includes('ginou jisshu')||visa.includes('technical intern'))data.tinggal='Technical Intern (Ginou Jisshu)';
    else if(!TGL.includes(data.tinggal))data.tinggal=data.tinggal.trim();
  }
  return {data,recognized};
}
const KEEP_CASE=['foto','email','instagram','tiktok'];
/* Penghitung pemakaian pilihan pada data anggota (untuk cegah hapus) */
const hitungPemakaianAnggota=field=>value=>S.members.filter(m=>String(m[field]||'').trim().toLowerCase()===String(value||'').trim().toLowerCase()).length;
function fld(l,k,o){o=o||{};const f=S.form;let e;
  if(o.opts&&o.managed){
    const ms=managedSelect({key:o.managed.key,bawaan:o.opts,value:String(f[k]||''),placeholder:o.ph||'Pilih',countUsage:o.managed.countUsage,onChange:v=>{f[k]=v?v.toUpperCase():''}});
    return h('label',{class:'lb'},l,ms);
  }
  if(o.opts)e=h('select',{},h('option',{value:''},o.ph||'Pilih'),...o.opts.map(x=>h('option',{value:x},x)));
  else if(o.area)e=h('textarea',{rows:3,placeholder:o.ph||''});
  else e=h('input',{placeholder:o.ph||'',type:o.type||'text'});
  if(o.opts){
    const option=o.opts.find(value=>value.toUpperCase()===String(f[k]||'').toUpperCase());
    if(f[k]&&!option)e.append(h('option',{value:String(f[k]).toUpperCase()},String(f[k]).toUpperCase()));
    e.value=option||String(f[k]||'').toUpperCase();
    e.onchange=()=>{f[k]=e.value.toUpperCase()};
  }else{
    const keepCase=KEEP_CASE.includes(k),fix=v=>keepCase?v:v.toUpperCase();
    e.value=fix(String(f[k]||''));
    e.oninput=()=>{
      const start=e.selectionStart;
      e.value=fix(e.value);
      f[k]=e.value;
      if(start!==null&&typeof e.setSelectionRange==='function'&&(['text','search','tel','url','password'].includes(e.type)||e.tagName==='TEXTAREA'))e.setSelectionRange(start,start);
    };
  }
  return h('label',{class:'lb'},l,e)}
const box=(...k)=>h('div',{class:'card',style:'display:block'},...k);
function autoFill(txt){
  if(!S.admin)return;
  if(!txt.trim()){alert('Tempel data diri terlebih dahulu.');return}
  const {data,recognized}=parseMemberPaste(txt);
  if(!recognized.length){alert('Data belum dikenali. Pastikan setiap baris memakai format "Nama Kolom : Isi".');return}
  Object.entries(data).forEach(([key,value])=>{if(value!==null&&value!==undefined&&value!=='')S.form[key]=cleanMemberValue(value).toUpperCase()});
  const location=inferJapanLocation(data.alamat_jp,S.form.alamat_jp,data.kota,S.form.kota,data.kec_jp,S.form.kec_jp,data.kodepos,S.form.kodepos,data.pref,S.form.pref,data.wilayah,S.form.wilayah);
  if(location){
    if(!S.form.pref)S.form.pref=location.pref.toUpperCase();
    if(!S.form.wilayah)S.form.wilayah=location.wilayah.toUpperCase();
    if(!S.form.kota&&location.kota)S.form.kota=location.kota.toUpperCase();
  }
  render();
  const invalidDate=recognized.includes('lahir')&&!data.lahir;
  alert('Data berhasil dibaca ('+recognized.length+' kolom). Periksa kembali isian sebelum disimpan.'+
    (invalidDate?' Format tanggal lahir tidak dikenali; isi tanggal lahir secara manual.':'')+
    ((!S.form.pref||!S.form.wilayah)?' Prefektur/wilayah belum dapat dikenali dari alamat. Pilih wilayah di Shikoku atau Okayama dan lengkapi alamat Jepang.':''));
}
async function up(file,key,multi){
  if(!file)return;
  if(!S.admin){alert('Hanya admin yang dapat mengunggah foto dan dokumen anggota.');return}
  if(S.memberUploadState?.form===S.form&&S.memberUploadState.status==='uploading')return;
  const targetForm=S.form;
  S.memberUploadState={form:targetForm,key,status:'uploading',progress:0,fileName:file.name||'',message:S.supabase?'Mengunggah file ke penyimpanan bersama...':'Menyiapkan file di perangkat ini...'};
  render();
  /* Progres SUNGGUHAN unggahan dilaporkan ke status bersama ini, lalu
     Tombol Unggah V2 di formulir menggambar ulang bilahnya langsung. */
  const laporProgres=p=>{
    const st=S.memberUploadState;
    if(st&&st.form===targetForm&&st.status==='uploading'){st.progress=p;if(typeof uv2Segarkan==='function')uv2Segarkan()}
  };
  try{
    /* Foto anggota (bukan dokumen surat): bila peramban mendukung
       pendeteksian wajah, foto dipotong otomatis ke area wajah + leher
       SEBELUM disimpan, supaya wajah tampil besar & jelas di kartu.
       Deteksi tidak tersedia/gagal -> berkas asal dipakai apa adanya. */
    let berkas=file;
    if(key==='foto'&&!multi&&typeof siapkanFotoAnggotaOtomatis==='function'){
      try{berkas=await siapkanFotoAnggotaOtomatis(file)}catch(e){berkas=file}
    }
    if(berkas&&berkas.name){const st=S.memberUploadState;if(st&&st.form===targetForm)st.fileName=berkas.name}
    const id=S.supabase?await uploadPrivateMemberMedia(berkas,laporProgres):await readLocalImageDataUrl(berkas,laporProgres);
    targetForm[key]=multi?[...(targetForm[key]||[]),id]:id;
    S.memberUploadState={form:targetForm,key,status:'success',progress:100,fileName:(berkas&&berkas.name)||file.name||'',message:'File berhasil diunggah. Simpan profil untuk menyimpan perubahan.'};
    render();
  }catch(error){
    console.error('Unggah media anggota gagal:',error);
    const detail=[error.message,error.error_description,error.statusCode,error.code].filter(Boolean).join(' · ');
    const lower=detail.toLowerCase();
    let message=detail||'Kesalahan tidak diketahui';
    if(lower.includes('bucket')&&(lower.includes('not found')||lower.includes('does not exist'))){
      message='Bucket member-files belum tersedia. Jalankan ulang file supabase/schema.sql di Supabase SQL Editor.';
    }else if(lower.includes('row-level security')||lower.includes('unauthorized')||lower.includes('not authorized')||String(error.statusCode)==='403'){
      message='Supabase menolak unggahan. Pastikan akun ini berstatus admin dan kebijakan Storage dari supabase/schema.sql sudah dijalankan.';
    }else if(lower.includes('too large')||lower.includes('payload')||lower.includes('size limit')){
      message='File terlalu besar untuk batas unggah Supabase. Pilih file yang lebih kecil.';
    }
    S.memberUploadState={form:targetForm,key,status:'error',message:'Gagal mengunggah: '+message};
    render();
  }
}
/* Status unggah formulir anggota untuk satu kunci isian ('foto'/'surat')
   — dibaca Tombol Unggah V2 (unggah-v2.js) untuk menampilkan tahapnya. */
function statusUnggahAnggota(key){
  return S.memberUploadState&&S.memberUploadState.form===S.form&&S.memberUploadState.key===key?S.memberUploadState:null;
}
/* Tombol pilih berkas kini memakai pola Tombol Unggah V2 (pil ringkas):
   diam -> diseret berkas -> persen hijau saat mengunggah -> "✓ Terunggah".
   Perilaku memilih berkasnya sama seperti tombol lama. */
function pick(label,acc,cap,cb,ambilStatus){
  return tombolUnggahV2({label,accept:acc,capture:!!cap,ikon:cap?'camera':'uploadCloud',status:ambilStatus,
    onFiles:files=>cb(files[0])});
}
/* Area seret-tempel foto/dokumen anggota: pola Tombol Unggah V2 varian
   besar, menggantikan drop-zone lama dengan perilaku yang sama
   (ketuk = memilih berkas, seret-tempel = langsung mengunggah). */
function dropZone(label,accept,key,multi){
  return tombolUnggahV2({label,sub:'Seret berkas ke sini, atau ketuk untuk memilih',accept,multiple:!!multi,besar:true,
    status:()=>statusUnggahAnggota(key),
    onFiles:files=>{Array.from(files||[]).forEach(file=>up(file,key,multi))}});
}
async function saveForm(){
  const f=S.form;
  if(S.memberUploadState?.form===f&&S.memberUploadState.status==='uploading'){alert('Tunggu sampai unggah file selesai sebelum menyimpan profil.');return}
  if(!(f.nama||'').trim()){alert('Nama lengkap wajib diisi.');return}
  const inferredLocation=inferJapanLocation(f.alamat_jp,f.kota,f.kec_jp,f.kodepos,f.pref,f.wilayah);
  if(inferredLocation){
    if(!f.pref)f.pref=inferredLocation.pref;
    if(!f.wilayah)f.wilayah=inferredLocation.wilayah;
    if(!f.kota&&inferredLocation.kota)f.kota=inferredLocation.kota;
  }
  if(!f.pref||!f.wilayah){
    alert('Prefektur dan wilayah belum terisi. Lengkapi alamat Jepang yang mencantumkan prefektur, kota, atau kode pos di Shikoku/Okayama, atau pilih secara manual.');
    return;
  }
  const allowedPref=PREF.find(pref=>pref.toLowerCase()===String(f.pref).trim().toLowerCase());
  const allowedRegion=wilayahEfektif().some(([name])=>name.toLowerCase()===String(f.wilayah).trim().toLowerCase());
  if(!allowedPref||!allowedRegion){
    alert('Data anggota dibatasi untuk prefektur Shikoku dan Okayama. Periksa kembali prefektur dan wilayah.');
    return;
  }
  f.pref=allowedPref;
  /* Pin manual: hanya koordinat valid yang disimpan; selain itu bidang
     dibuang supaya anggota kembali ke penempatan otomatis. */
  if(f.pinManual){
    const lat=Number(f.pinManual.lat),lng=Number(f.pinManual.lng);
    if(isFinite(lat)&&isFinite(lng)&&lat>=20&&lat<=50&&lng>=120&&lng<=155)f.pinManual={lat:Number(lat.toFixed(6)),lng:Number(lng.toFixed(6))};
    else delete f.pinManual;
  }
  const d={...f};delete d.id;Object.keys(d).forEach(key=>{if(typeof d[key]!=='string')return;const v=cleanMemberValue(d[key]);d[key]=key==='email'?v.toLowerCase():KEEP_CASE.includes(key)?v:v.toUpperCase()});d.peran=d.peran||'ANGGOTA';
  try{if(f.id)await S.db.collection('members').doc(f.id).set(d);else{await S.db.collection('members').add({...d,at:Date.now()});/* Anggota BARU berhasil ditambahkan: catat pemberitahuannya untuk kotak di Pengaturan admin (home.js). Kegagalan mencatat tidak menggagalkan penyimpanan anggota yang sudah berhasil ini. */if(typeof catatNotifAnggotaBaru==='function'){try{await catatNotifAnggotaBaru(d)}catch(ne){console.error('Pemberitahuan anggota baru gagal dicatat:',ne)}}}S.form=null;S.memberUploadState=null;S.formPinOpen=false;S.formPinTemp=null;S.formPinAlamatHasil='';render()}catch(e){console.error(e);alert('Tidak bisa menyimpan: '+(e.message||'periksa koneksi dan izin database'))}}
function memberFormCard(){
  const f=S.form;
  if(!f.id&&!f.kode){
    const n=Math.max(S.members.length,...S.members.map(member=>parseInt(String(member.kode||'').split('-').pop())||0))+1;
    f.kode='IJCCS-'+String(n).padStart(4,'0');
  }
  const years=Array.from({length:12},(_,index)=>String(new Date().getFullYear()-index));
  const fieldGrid=(...fields)=>h('div',{class:'member-form-grid'},...fields);
  const topCard=()=>{
    const text=S.admin?h('textarea',{rows:1,placeholder:'Tempel teks data anggota'}):null;if(text)text.value='';
    return box(h('div',{class:'member-top-card'},
      fld('Wilayah anggota *','wilayah',{opts:WILAYAH.map(([name])=>name),ph:'Pilih wilayah',managed:{key:'wilayah',countUsage:value=>S.members.filter(m=>memberRegion(m)===value).length}}),
      S.admin&&h('div',{class:'member-top-auto'},
        h('span',{class:'member-top-label'},'Isi Otomatis'),
        text,
        h('button',{class:'btn s',onclick:()=>autoFill(text.value)},'Isi Otomatis'))));
  };
  const photoBox=()=>box(h('b',{},'Foto Setengah Badan (terbaru)'),
    f.foto&&h('img',{...memberMediaAttributes(f.foto,'src'),style:'width:88px;height:88px;border-radius:18px;object-fit:cover;object-position:center 20%;display:block;margin:10px 0'}),
    S.memberUploadState?.form===f&&h('p',{class:'warn '+(S.memberUploadState.status==='error'?'storage-warning':'')},S.memberUploadState.message),
    h('div',{class:'fl'},pick('Ambil foto','image/jpeg,image/png,image/webp',1,file=>up(file,'foto'),()=>statusUnggahAnggota('foto')),pick('Pilih foto','image/jpeg,image/png,image/webp',0,file=>up(file,'foto'),()=>statusUnggahAnggota('foto'))),
    dropZone('Ganti foto setengah badan','image/jpeg,image/png,image/webp','foto',0))
  const pinBox=()=>{
    const manual=(typeof pinManualCoords==='function')?pinManualCoords(f):null;
    const anak=[
      h('div',{class:'form-pin-head'},h('b',{},'Posisi Pin di Peta'),h('span',{class:'form-pin-sumber'},manual?'Posisi manual':'Otomatis dari alamat'))
    ];
    /* Isi hasil penempatan pin TIDAK ditampilkan di bagian ini: alamat
       dari titik pin tetap terisi ke field Alamat di Jepang & Kode Pos
       seperti biasa dan ikut tersimpan saat formulir disimpan — hanya
       tampilannya di sini yang diganti. Sebagai gantinya, bila anggota
       sudah punya posisi (pin manual atau hasil geocoding alamatnya),
       tampil satu link 'Lihat Posisi di Peta' yang membuka panel peta
       yang sudah ada di bawah ini, terpusat pada pin anggota itu dengan
       penandanya terlihat. Anggota tanpa posisi apa pun tidak
       menampilkan link. */
    const posisiPin=(typeof posisiPinAnggota==='function')?posisiPinAnggota(f):(manual?{coords:manual,manual:true}:null);
    if(posisiPin)anak.push(h('p',{class:'form-pin-lihat'},h('a',{class:'member-contact-link pin-lihat-link',href:'#',onclick:ev=>{
      ev.preventDefault();
      S.formPinTemp=[posisiPin.coords[0],posisiPin.coords[1]];
      S.formPinOpen=true;render();
      setTimeout(()=>{const el=document.getElementById('form-pin-map');if(el)el.scrollIntoView({behavior:'smooth',block:'center'})},80);
    }},'Lihat Posisi di Peta')));
    const tombol=[
      h('button',{type:'button',class:'btn s',onclick:()=>{
        if(!S.admin){alert('Hanya admin yang dapat meletakkan pin.');return}
        S.formPinTemp=manual?[manual[0],manual[1]]:null;
        S.formPinOpen=true;render();
        setTimeout(()=>{const el=document.getElementById('form-pin-map');if(el)el.scrollIntoView({behavior:'smooth',block:'center'})},80);
      }},manual?'Ubah Posisi Pin':'Letakkan Pin di Peta')
    ];
    if(manual)tombol.push(h('button',{type:'button',class:'btn s',onclick:()=>{delete f.pinManual;S.formPinTemp=null;S.formPinOpen=false;S.formPinAlamatHasil='';render()}},'Hapus Pin Manual'));
    anak.push(h('div',{class:'fl form-pin-actions'},...tombol));
    if(S.formPinOpen){
      anak.push(h('div',{class:'form-pin-panel'},
        h('p',{class:'sub',style:'margin:0 0 8px'},'Ketuk peta untuk meletakkan pin, atau geser penanda ke posisi yang tepat. Sesudah menekan "Pakai Posisi Ini", alamat dari titik itu terisi otomatis ke field Alamat di Jepang (dan Kode Pos bila tersedia).'),
        h('div',{id:'form-pin-map',role:'application','aria-label':'Peta untuk meletakkan pin anggota'}),
        h('p',{class:'form-pin-coords',id:'form-pin-coords'},manual?'Pin manual sudah terpasang — ketuk titik baru atau geser penanda bila ingin mengubahnya.':'Belum ada titik dipilih — ketuk peta untuk meletakkan pin.'),
        h('div',{class:'fl'},
          h('button',{type:'button',class:'btn s',onclick:async()=>{
            const t=S.formPinTemp;
            if(!t||t.length!==2){alert('Ketuk peta dulu untuk memilih titik pin.');return}
            if(S.formPinBusy)return;
            S.formPinBusy=true;
            f.pinManual={lat:Number(Number(t[0]).toFixed(6)),lng:Number(Number(t[1]).toFixed(6))};
            /* Geocoding terbalik atas titik terpilih: yang dicatat di
               field alamat adalah TEKS ALAMAT titik itu, bukan angka
               koordinatnya. Alamat tidak ditemukan -> field alamat lama
               tidak ditimpa, pin tetap dipakai. */
            const status=document.getElementById('form-pin-coords');
            if(status)status.textContent='Mencari alamat dari titik…';
            let hasil=null;
            try{hasil=(typeof petaReverseGeocode==='function')?await petaReverseGeocode(t):null}catch(e){hasil=null}
            S.formPinBusy=false;
            if(hasil&&hasil.alamat){
              f.alamat_jp=hasil.alamat;
              if(hasil.kodepos)f.kodepos=hasil.kodepos;
              S.formPinAlamatHasil=hasil.alamat;
              const loc=inferJapanLocation(hasil.alamat,hasil.kodepos||'');
              if(loc){
                if(!f.pref)f.pref=loc.pref.toUpperCase();
                if(!f.wilayah)f.wilayah=loc.wilayah.toUpperCase();
                if(!f.kota&&loc.kota)f.kota=loc.kota.toUpperCase();
              }
            }else{
              S.formPinAlamatHasil='';
            }
            S.formPinOpen=false;S.formPinTemp=null;render();
            if(!hasil)alert('Alamat tidak ditemukan dari titik ini — alamat bisa diisi manual');
          }},'Pakai Posisi Ini'),
          h('button',{type:'button',class:'btn s',onclick:()=>{S.formPinOpen=false;S.formPinTemp=null;render()}},'Batal'))));
    }
    return h('div',{class:'form-pin-box'},...anak);
  };
  const documentBox=()=>box(h('b',{},'Foto Surat Sambung'),
    ...(f.surat||[]).map((id,index)=>h('div',{class:'member-file-row'},h('a',{...memberMediaAttributes(id,'href'),target:'_blank'},icon('attachment',16),h('span',{},'Lampiran '+(index+1))),h('button',{class:'btn s btn-eh',onclick:()=>{f.surat=f.surat.filter(value=>value!==id);render()}},'Hapus'))),
    h('div',{class:'fl'},pick('Ambil / foto dokumen','image/*,application/pdf',1,file=>up(file,'surat',1),()=>statusUnggahAnggota('surat')),pick('Pilih dokumen','image/*,application/pdf',0,file=>up(file,'surat',1),()=>statusUnggahAnggota('surat'))),
    dropZone('Tambah foto atau PDF surat sambung','image/*,application/pdf','surat',1));
  return h('div',{class:'member-editor'},
    h('div',{class:'member-editor-heading'},h('button',{class:'btn s',onclick:()=>{S.form=null;S.formPinOpen=false;S.formPinTemp=null;S.formPinAlamatHasil='';render()}},'← Kembali'),
      h('div',{},h('p',{class:'member-eyebrow'},'DATA KOMUNITAS'),h('h1',{},f.id?'Edit data anggota':'Anggota baru'))),
    topCard(),
    box(h('div',{class:'member-section-heading'},h('b',{},'Profil anggota')),
      fieldGrid(fld('Nama lengkap *','nama'),fld('Nomor HP / WhatsApp','wa',{type:'tel'}),fld('Jenis kelamin','kelamin',{opts:['Laki-laki','Perempuan'],ph:'Pilih jenis kelamin',managed:{key:'kelamin',countUsage:hitungPemakaianAnggota('kelamin')}}),fld('Tanggal lahir','lahir',{type:'date'}),fld('Peran','peran',{opts:PERAN}),fld('Status pernikahan','nikah',{opts:['Belum menikah','Menikah','Cerai'],ph:'Pilih status pernikahan',managed:{key:'nikah',countUsage:hitungPemakaianAnggota('nikah')}}),fld('MT','mt'),fld('Bulan kedatangan','bln',{opts:BLN}),fld('Tahun kedatangan','thn',{opts:years}),fld('Mulai tinggal di Jepang','mulai_jp',{ph:'Contoh: 22-09-2026'}),fld('Email','email',{type:'email'}),fld('Instagram','instagram',{ph:'@username'}),fld('Facebook','facebook'))),
    box(h('div',{class:'member-section-heading'},h('b',{},'Kontak & keluarga')),
      fieldGrid(fld('Nama pengurus daerah','pengurus'),fld('Nomor HP pengurus daerah','hp_pengurus',{type:'tel'}),fld('Nama orang tua','ortu'),fld('Nomor HP orang tua','hp_ortu',{type:'tel'}))),
    box(h('div',{class:'member-section-heading'},h('b',{},'Asal di Indonesia')),
      fieldGrid(fld('Kelompok','kelompok',{opts:[],ph:'Pilih kelompok',managed:{key:'kelompok',countUsage:hitungPemakaianAnggota('kelompok')}}),fld('Desa','desa'),fld('Daerah','daerah'),fld('Alamat Indonesia','alamat_id',{area:1}))),
    box(h('div',{class:'member-section-heading'},h('b',{},'Alamat & pekerjaan di Jepang')),
      fieldGrid(fld('Kode pos','kodepos',{inputmode:'numeric'}),fld('Alamat di Jepang','alamat_jp',{area:1}),fld('Stasiun terdekat','stasiun'),fld('Status visa','tinggal',{opts:TGL,ph:'Pilih status visa',managed:{key:'tinggal',countUsage:hitungPemakaianAnggota('tinggal')}}),fld('Bidang pekerjaan','bidang',{opts:BIDANG_PEKERJAAN_AWAL,ph:'Pilih bidang pekerjaan',managed:{key:'bidang',countUsage:hitungPemakaianAnggota('bidang')}}),fld('Nama perusahaan','perusahaan')),
      S.admin?pinBox():null),
    photoBox(),documentBox(),
    box(h('div',{class:'member-section-heading'},h('b',{},'Catatan tambahan')),fld('Catatan','catatan',{area:1})),
    h('div',{class:'member-editor-actions'},h('button',{class:'btn s',onclick:()=>{S.form=null;S.formPinOpen=false;S.formPinTemp=null;S.formPinAlamatHasil='';render()}},'Batal'),h('button',{class:'btn',onclick:saveForm},f.id?'Simpan perubahan':'Simpan anggota'))
  );
}

/* ===== Kepengurusan: POHON jabatan yang bisa diatur admin.
   Susunan disimpan sebagai satu dokumen 'susunan_pengurus' di koleksi
   'pengaturan' (pola yang sama dengan pesan sambutan dan daftar pilihan
   dropdown). Format baru (versi 2): {versi:2, simpul:[{id, nama, induk,
   urutan, pemegang}]} — setiap jabatan adalah simpul pohon: 'induk' id
   simpul di atasnya (null untuk jabatan puncak), 'urutan' urutan antar
   saudara, 'pemegang' id anggota dari daftar anggota (boleh kosong).
   Tingkat hierarki dihitung dari kedalaman pohon, bukan kolom terpisah.
   Format lama {pemegang:{kunci:uidAnggota}} dimigrasikan otomatis saat
   dibaca: jabatan bawaan menjadi simpul awal dan semua pemegang yang
   sudah ditetapkan dipertahankan pada jabatan yang sama.
   Hanya admin yang bisa mengubah struktur, dan pengaturannya tampil
   LANGSUNG di tabel (tidak ada mode khusus); anggota biasa hanya
   melihat tabel susunan kepengurusan yang bersih. Dokumen yang sama
   juga menyimpan 'labelKelompokPuncak': tulisan kepala kelompok
   teratas pada tabel (bawaan 'Pengurus Inti'), yang bisa diubah admin.
   Sejak versi 3 dokumen juga menyimpan 'kelompok': daftar KELOMPOK
   TAMBAHAN buatan admin ([{id, nama}]) yang tampil sebagai kartu tabel
   tersendiri di bawah kelompok-kelompok bawaan. Dapukan yang masuk ke
   kelompok tambahan tetap simpul pohon biasa (induk = jabatan puncak)
   dengan penanda 'kelompokId' pada simpulnya, supaya pengelompokan
   tampilnya mengikuti kelompok tambahan itu, bukan kelompok puncak.
   Kelompok tambahan yang belum dikenal data lama dianggap tidak ada,
   jadi migrasi aman: tampilan data lama persis sama seperti sebelumnya. ===== */
function susunanBawaan(pemegangSumber){
  const ambil=id=>(pemegangSumber&&pemegangSumber[id])||'';
  const nodes=[
    {id:'ketua',nama:'Ketua',induk:null,urutan:0,pemegang:ambil('ketua')},
    {id:'wakil-ketua',nama:'Wakil Ketua',induk:'ketua',urutan:0,pemegang:ambil('wakil-ketua')},
    {id:'sekretaris',nama:'Sekretaris',induk:'ketua',urutan:1,pemegang:ambil('sekretaris')},
    {id:'bendahara',nama:'Bendahara',induk:'ketua',urutan:2,pemegang:ambil('bendahara')},
    {id:'koord-wilayah',nama:'Koordinator Wilayah',induk:'ketua',urutan:3,pemegang:ambil('koord-wilayah')}
  ];
  wilayahEfektif().forEach(([name],i)=>{
    const id='koord-'+name;
    nodes.push({id,nama:'Koordinator '+name,induk:'koord-wilayah',urutan:i,pemegang:ambil(id),wilayah:name});
  });
  return nodes;
}
/* Rapikan pohon dari data tersimpan: buang simpul rusak, pastikan tepat
   satu akar (induk null), putus putaran dengan menaikkan simpul ke akar,
   dan nomor ulang urutan antar saudara. Mengembalikan null bila kosong. */
function susunanBersih(raw){
  if(!Array.isArray(raw))return null;
  const nodes=[],seen=new Set();
  raw.forEach(item=>{
    if(!item||typeof item!=='object')return;
    const id=String(item.id||'').trim(),nama=String(item.nama||'').trim();
    if(!id||!nama||seen.has(id))return;
    seen.add(id);
    const node={id,nama,induk:item.induk==null||item.induk===''?null:String(item.induk),urutan:Number.isFinite(Number(item.urutan))?Number(item.urutan):0,pemegang:item.pemegang?String(item.pemegang):''};
    if(item.wilayah)node.wilayah=String(item.wilayah);
    if(item.kelompokId)node.kelompokId=String(item.kelompokId);
    nodes.push(node);
  });
  if(!nodes.length)return null;
  const byId=new Map(nodes.map(n=>[n.id,n]));
  let roots=nodes.filter(n=>n.induk===null||!byId.has(n.induk));
  if(!roots.length){nodes[0].induk=null;roots=[nodes[0]]}
  const root=roots[0];
  roots.slice(1).forEach(n=>{n.induk=root.id});
  nodes.forEach(n=>{
    const visited=new Set([n.id]);let cur=n;
    while(cur.induk!==null){
      const parent=byId.get(cur.induk);
      if(!parent)break;
      if(visited.has(parent.id)){n.induk=root.id;break}
      visited.add(parent.id);cur=parent;
    }
  });
  const groups={};
  nodes.forEach(n=>{const k=n.induk||'';(groups[k]=groups[k]||[]).push(n)});
  Object.values(groups).forEach(list=>{list.sort((a,b)=>a.urutan-b.urutan);list.forEach((n,i)=>{n.urutan=i})});
  return nodes;
}
/* Pohon yang dipakai halaman: hasil langganan bila sudah tiba; sebelum
   itu pohon bawaan dengan pemegang format lama (bila ada). */
function susunanSimpul(){
  if(Array.isArray(S.susunanSimpul)&&S.susunanSimpul.length)return S.susunanSimpul;
  return susunanBawaan(S.susunanPemegang||{});
}
function susunanCari(nodes,id){return nodes.find(n=>n.id===id)||null}
function susunanAkar(nodes){return nodes.find(n=>n.induk===null)||nodes[0]||null}
function susunanAnak(nodes,id){return nodes.filter(n=>n.induk===id).sort((a,b)=>a.urutan-b.urutan)}
function susunanKeturunan(nodes,id){
  const set=new Set([id]);let berubah=true;
  while(berubah){berubah=false;nodes.forEach(n=>{if(n.induk&&set.has(n.induk)&&!set.has(n.id)){set.add(n.id);berubah=true}})}
  return set;
}
function susunanKedalaman(nodes,node){
  let depth=0,cur=node;const guard=new Set();
  while(cur&&cur.induk!==null&&!guard.has(cur.id)){guard.add(cur.id);cur=susunanCari(nodes,cur.induk);depth++}
  return depth;
}
function pemegangJabatan(node){
  return node&&node.pemegang?S.members.find(member=>member.id===node.pemegang)||null:null;
}
/* ===== Kelompok tambahan (kartu tabel tersendiri buatan admin) =====
   Daftar kelompok tambahan tersimpan di dokumen susunan sebagai
   'kelompok': [{id, nama}]. Rapikan dari data mentah: buang entri
   rusak/duplikat, nama kosong menjadi 'Kelompok Baru'. */
function susunanKelompokBersih(raw){
  if(!Array.isArray(raw))return [];
  const out=[],seen=new Set();
  raw.forEach(item=>{
    if(!item||typeof item!=='object')return;
    const id=String(item.id||'').trim();
    if(!id||seen.has(id))return;
    seen.add(id);
    out.push({id,nama:String(item.nama||'').trim()||'Kelompok Baru'});
  });
  return out;
}
function susunanKelompok(){
  return susunanKelompokBersih(S.susunanKelompok||[]);
}
function susunanKelompokAda(id){
  return !!id&&susunanKelompok().some(k=>k.id===id);
}
/* Kelompok TAMPIL sebuah simpul pada tabel:
   - 'kel:<id>' bila simpul bertanda kelompokId yang masih dikenal;
   - 'puncak' untuk jabatan puncak dan anak-anak langsungnya;
   - 'cabang:<id induk>' untuk anak dapukan lain mana pun. */
function susunanKunciKelompok(nodes,node){
  if(node.kelompokId&&susunanKelompokAda(node.kelompokId))return 'kel:'+node.kelompokId;
  const root=susunanAkar(nodes);
  if(!root||node.id===root.id||node.induk===root.id)return 'puncak';
  return 'cabang:'+node.induk;
}
/* Daftar saudara SATU KELOMPOK TAMPIL dengan simpul ini, terurut —
   inilah daftar yang urutannya diatur dengan menyeret barisnya
   langsung di tabel (seret manual di dalam kelompoknya sendiri).
   Jabatan puncak sendirian dalam daftarnya. */
function susunanSaudaraKelompok(nodes,node){
  if(node.induk===null)return [node];
  const kunci=susunanKunciKelompok(nodes,node);
  return nodes.filter(n=>n.induk!==null&&susunanKunciKelompok(nodes,n)===kunci).sort((a,b)=>a.urutan-b.urutan);
}
/* Tulisan kepala kelompok teratas pada tabel. Tersimpan tersendiri di
   dokumen susunan sebagai 'labelKelompokPuncak'; kosong = bawaan. */
function labelKelompokPuncak(){
  const label=String(S.susunanLabelPuncak||'').trim();
  return label||'Pengurus Inti';
}
async function simpanLabelKelompokPuncak(label){
  S.susunanLabelPuncak=String(label||'').trim();
  await simpanSusunan(susunanSimpul());
}
async function simpanSusunan(nodes,kelompokBaru){
  if(Array.isArray(kelompokBaru))S.susunanKelompok=susunanKelompokBersih(kelompokBaru);
  const kelompok=susunanKelompok();
  const bersih=susunanBersih(nodes)||[];
  /* Penanda kelompokId yang kelompoknya sudah tidak ada dibuang, supaya
     dapukannya kembali ke kelompok menurut induknya (tidak yatim). */
  bersih.forEach(n=>{if(n.kelompokId&&!kelompok.some(k=>k.id===n.kelompokId))delete n.kelompokId});
  S.susunanSimpul=bersih;
  const map={};bersih.forEach(n=>{if(n.pemegang)map[n.id]=n.pemegang});
  S.susunanPemegang=map;
  if(S.db)await S.db.collection('pengaturan').doc('susunan_pengurus').set({versi:3,simpul:bersih,labelKelompokPuncak:String(S.susunanLabelPuncak||'').trim(),kelompok,at:Date.now()});
}
function subscribeSusunan(){
  if(!S.db)return ()=>{};
  try{
    return S.db.collection('pengaturan').onSnapshot(snap=>{
      const doc=(snap.docs||[]).find(d=>d.id==='susunan_pengurus');
      const data=doc&&typeof doc.data==='function'?doc.data():null;
      const labelBaru=data&&typeof data.labelKelompokPuncak==='string'?data.labelKelompokPuncak:'';
      const kelompokBaru=susunanKelompokBersih(data?data.kelompok:null);
      let next=(data&&Array.isArray(data.simpul))?susunanBersih(data.simpul):null;
      if(!next){
        /* Migrasi format lama {pemegang:{...}}: jabatan bawaan menjadi
           simpul awal, pemegang lama dipertahankan pada jabatannya. */
        const legacy=data&&data.pemegang&&typeof data.pemegang==='object'&&!Array.isArray(data.pemegang)?data.pemegang:{};
        next=susunanBawaan(legacy);
        Object.keys(legacy).forEach(key=>{
          if(key.indexOf('koord-')===0&&key!=='koord-wilayah'&&!next.some(n=>n.id===key)){
            next.push({id:key,nama:'Koordinator '+key.slice(6),induk:'koord-wilayah',urutan:next.filter(n=>n.induk==='koord-wilayah').length,pemegang:legacy[key]||'',wilayah:key.slice(6)});
          }
        });
        next=susunanBersih(next);
      }
      if(JSON.stringify(next)!==JSON.stringify(S.susunanSimpul||null)||labelBaru!==String(S.susunanLabelPuncak||'')||JSON.stringify(kelompokBaru)!==JSON.stringify(susunanKelompok())){
        S.susunanLabelPuncak=labelBaru;
        S.susunanKelompok=kelompokBaru;
        S.susunanSimpul=next;
        const map={};(next||[]).forEach(n=>{if(n.pemegang)map[n.id]=n.pemegang});
        S.susunanPemegang=map;
        if(S.view==='susunan')renderDariData();
      }
    },error=>{console.error('Susunan pengurus gagal dimuat:',error)});
  }catch(error){console.error('Susunan pengurus gagal dimuat:',error);return ()=>{}}
}
/* ===== Aksi perubahan struktur (semua lewat simpanSusunan) ===== */
/* Ganti nama dapukan saja — dipakai edit langsung pada nama dapukan
   yang tertera di barisnya. */
async function gantiNamaJabatan(id,nama){
  await simpanSusunan(susunanSimpul().map(n=>n.id===id?{...n,nama}:n));
}
/* Ganti pemegang dapukan saja — dipakai edit langsung pada nama
   pemegang yang tertera di barisnya (pemilih anggota di tempat). */
async function gantiPemegangDapukan(id,memberId){
  await simpanSusunan(susunanSimpul().map(n=>n.id===id?{...n,pemegang:memberId||''}:n));
}
/* Simpan pengaturan satu dapukan SEKALIGUS (nama + pemegang) dalam
   satu penulisan — dipakai tombol Simpan pada panel pengaturan yang
   dibuka tombol gerigi di ujung kanan baris. */
async function simpanPengaturanDapukan(id,nama,memberId){
  await simpanSusunan(susunanSimpul().map(n=>n.id===id?{...n,nama,pemegang:memberId||''}:n));
}
/* Tambah dapukan baru TANPA pilihan posisi/acuan: dapukan baru selalu
   masuk sebagai saudara di KELOMPOK YANG SAMA dengan sasarannya, pada
   urutan paling bawah kelompok itu. Sasaran dinyatakan sebagai
   {induk, kelompokId}: dari pengaturan inline sebuah baris, sasarannya
   kelompok baris itu sendiri; dari tombol tambah di kaki kartu sebuah
   kelompok, sasarannya kelompok kartu itu. Mengatur urutan sesudahnya
   sepenuhnya manual dengan menyeret barisnya langsung di tabel. */
async function tambahDapukanBaru(nama,sasaran,memberId){
  const nodes=susunanSimpul().map(n=>({...n}));
  const root=susunanAkar(nodes);
  if(!root)return;
  const indukId=sasaran&&sasaran.induk?sasaran.induk:root.id;
  if(!susunanCari(nodes,indukId))return;
  const kelompokId=sasaran&&sasaran.kelompokId&&susunanKelompokAda(sasaran.kelompokId)?sasaran.kelompokId:'';
  const id='jab-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const urutan=nodes.filter(n=>n.induk===indukId).reduce((maks,n)=>Math.max(maks,n.urutan),-1)+1;
  const nodeBaru={id,nama,induk:indukId,urutan,pemegang:memberId||''};
  if(kelompokId)nodeBaru.kelompokId=kelompokId;
  nodes.push(nodeBaru);
  await simpanSusunan(nodes);
}
/* Hapus jabatan: anak-anaknya NAIK ke induk jabatan yang dihapus (tidak
   ikut terhapus), disisipkan pada posisi jabatan itu di antara saudara;
   pemegang jabatan yang dihapus menjadi tidak menjabat. */
async function hapusJabatan(id){
  const nodes=susunanSimpul().map(n=>({...n}));
  const target=nodes.find(n=>n.id===id);
  if(!target||target.induk===null)return;
  const parentId=target.induk;
  const anak=nodes.filter(n=>n.induk===id).sort((a,b)=>a.urutan-b.urutan);
  anak.forEach(n=>{n.induk=parentId;if(target.kelompokId&&!n.kelompokId)n.kelompokId=target.kelompokId});
  const rest=nodes.filter(n=>n.id!==id);
  const saudara=rest.filter(n=>n.induk===parentId&&!anak.includes(n)).sort((a,b)=>a.urutan-b.urutan);
  const pos=Math.min(target.urutan,saudara.length);
  [...saudara.slice(0,pos),...anak,...saudara.slice(pos)].forEach((n,i)=>{n.urutan=i});
  await simpanSusunan(rest);
}
/* Simpan urutan baru sesudah baris diseret (drag) di dalam kelompok
   tampilnya: nilai 'urutan' milik anggota kelompok itu dipakai ulang
   (himpunan nilainya sama, hanya pemiliknya bertukar mengikuti urutan
   hasil seret), jadi dapukan dari kelompok lain yang kebetulan satu
   induk tidak ikut bergeser. idsBaru = urutan id hasil seret. */
async function susunanAturUrutanGrup(grupItems,idsBaru){
  const nodes=susunanSimpul().map(n=>({...n}));
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const nilai=grupItems.map(n=>n.urutan).sort((a,b)=>a-b);
  idsBaru.forEach((id,i)=>{const n=byId.get(id);if(n)n.urutan=nilai[i]});
  await simpanSusunan(nodes);
}
/* ===== Aksi kelompok tambahan (kartu tabel tersendiri) ===== */
async function tambahKelompokBaru(){
  const kelompok=susunanKelompok();
  kelompok.push({id:'kel-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),nama:'Kelompok Baru'});
  await simpanSusunan(susunanSimpul(),kelompok);
}
async function gantiNamaKelompok(id,nama){
  await simpanSusunan(susunanSimpul(),susunanKelompok().map(k=>k.id===id?{...k,nama}:k));
}
/* Hapus kelompok tambahan: hanya boleh bila kelompok itu KOSONG.
   Mengembalikan false bila masih berisi dapukan (pemanggil memberi
   peringatan untuk mengosongkan dulu). */
async function hapusKelompok(id){
  if(susunanSimpul().some(n=>n.kelompokId===id&&susunanKelompokAda(id)))return false;
  await simpanSusunan(susunanSimpul(),susunanKelompok().filter(k=>k.id!==id));
  return true;
}
/* ===== Panel & formulir inline di dalam tabel (tanpa tombol X) =====
   S.susunanInline menandai SATU panel/formulir yang sedang terbuka:
   {jenis:'atur', id} — panel PENGATURAN baris dapukan itu, terbuka di
   bawah barisnya lewat tombol gerigi (nama dapukan + pemegang +
   Simpan + Hapus); {jenis:'tambah', kunci} — formulir tambah dapukan
   di kaki kartu kelompok berkunci itu. Membuka panel pada baris lain
   memindahkannya ke sana; menekan bidang di luar panel menutupnya.
   Nama yang tertera di baris TIDAK lagi bisa diketuk untuk mengedit:
   sekali ketuk pada nama pemegang membuka Kartu ID anggota itu. */
function toggleTambahSusunan(kunci){
  const cur=S.susunanInline;
  S.susunanInline=cur&&cur.jenis==='tambah'&&cur.kunci===kunci?null:{jenis:'tambah',kunci};
  render();
}
function tutupInlineSusunan(){S.susunanInline=null;render()}
/* Pemilih pemegang jabatan: SATU field gabungan (combobox/autocomplete).
   Field menampilkan nama pemegang saat ini; mengetik langsung memunculkan
   daftar saran melayang di bawah field, bersumber dari daftar anggota
   (nama mengandung ketikan, tidak peka huruf besar/kecil, cocok dari
   tengah nama). Menyentuh field dengan ketikan kosong menampilkan
   seluruh daftar anggota. Baris teratas selalu '— Tanpa pemegang —'
   untuk mengosongkan jabatan. Daftar menutup saat memilih saran atau
   menyentuh bidang di luar field/daftar. Nilai komponen (.value) tetap
   uid anggota terpilih atau '' supaya pemanggil tidak berubah. Bila
   pemanggil memberi onPilih, fungsi itu dipanggil SETIAP kali pengguna
   memilih saran (termasuk '— Tanpa pemegang —'). Panel pengaturan
   dapukan memakainya TANPA onPilih: pilihan hanya terbaca lewat
   .value saat tombol Simpan panel ditekan. */
function susunanPilihAnggota(currentId,onPilih){
  const daftar=[...S.members].sort((a,b)=>(a.nama||'').localeCompare(b.nama||'','id'));
  const cariNama=id=>daftar.find(m=>m.id===id)||null;
  let terpilih=cariNama(currentId)?currentId:'';
  let sorot=-1;
  let barisPilihan=[];
  const input=h('input',{type:'text',placeholder:'Ketik nama anggota…',autocomplete:'off',role:'combobox','aria-expanded':'false','aria-autocomplete':'list'});
  if(terpilih)input.value=cariNama(terpilih).nama||'';
  const daftarEl=h('div',{class:'anggota-saran',role:'listbox'});
  daftarEl.style.display='none';
  const tutup=()=>{
    daftarEl.style.display='none';
    daftarEl.replaceChildren();
    sorot=-1;barisPilihan=[];
    input.setAttribute('aria-expanded','false');
  };
  const pilih=id=>{
    terpilih=id||'';
    const m=terpilih?cariNama(terpilih):null;
    input.value=m?(m.nama||''):'';
    tutup();
    if(typeof onPilih==='function')onPilih(terpilih);
  };
  const buka=()=>{
    const teks=input.value;
    const pemegang=terpilih?cariNama(terpilih):null;
    /* Bila isi field masih nama pemegang terpilih (baru disentuh), tampilkan
       daftar lengkap; selain itu saring menurut ketikan. */
    const q=pemegang&&teks===(pemegang.nama||'')?'':teks.trim().toLowerCase();
    const cocok=daftar.filter(m=>!q||(m.nama||'').toLowerCase().includes(q));
    barisPilihan=[];sorot=-1;
    const barisKosong=h('div',{class:'anggota-opt anggota-opt-clear',role:'option'},'— Tanpa pemegang —');
    barisKosong.addEventListener('pointerdown',ev=>{ev.preventDefault();pilih('')});
    barisPilihan.push({el:barisKosong,id:''});
    const anak=[barisKosong];
    if(!cocok.length){
      anak.push(h('div',{class:'anggota-opt anggota-opt-note'},'Tidak ada anggota dengan nama itu'));
    }else{
      cocok.forEach(member=>{
        const baris=h('div',{class:'anggota-opt',role:'option'},
          member.foto?h('img',{class:'org-mini',...memberMediaAttributes(member.foto,'src'),alt:''}):h('span',{class:'org-mini org-avatar-ph'},(member.nama||'?').trim().slice(0,1).toUpperCase()),
          h('span',{class:'anggota-opt-info'},h('b',{},member.nama||'Tanpa nama'),h('small',{},memberRegion(member))));
        baris.addEventListener('pointerdown',ev=>{ev.preventDefault();pilih(member.id)});
        barisPilihan.push({el:baris,id:member.id});
        anak.push(baris);
      });
    }
    daftarEl.replaceChildren(...anak);
    daftarEl.style.display='block';
    input.setAttribute('aria-expanded','true');
    if(typeof hydrateMemberMedia==='function')hydrateMemberMedia();
  };
  input.addEventListener('focus',buka);
  input.addEventListener('input',()=>{
    const m=terpilih?cariNama(terpilih):null;
    if(!m||input.value!==(m.nama||''))terpilih='';
    buka();
  });
  input.addEventListener('keydown',ev=>{
    if(daftarEl.style.display==='none'){
      if(ev.key==='ArrowDown'){ev.preventDefault();buka()}
      return;
    }
    if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){
      ev.preventDefault();
      if(!barisPilihan.length)return;
      sorot=ev.key==='ArrowDown'?(sorot+1)%barisPilihan.length:(sorot-1+barisPilihan.length)%barisPilihan.length;
      barisPilihan.forEach((b,i)=>b.el.classList.toggle('on',i===sorot));
      barisPilihan[sorot].el.scrollIntoView({block:'nearest'});
    }else if(ev.key==='Enter'){
      if(sorot>=0&&barisPilihan[sorot]){ev.preventDefault();pilih(barisPilihan[sorot].id)}
    }else if(ev.key==='Escape'){
      tutup();
    }
  });
  input.addEventListener('blur',()=>{setTimeout(()=>{if(document.activeElement!==input)tutup()},150)});
  const wadah=h('div',{class:'anggota-picker'},input,daftarEl);
  /* Sentuhan di luar field/daftar menutup daftar saran (tanpa tombol X).
     Pendengar membersihkan dirinya sendiri begitu komponen terlepas
     dari dokumen karena panel digambar ulang. */
  const onDocPointer=ev=>{
    if(!wadah.isConnected){document.removeEventListener('pointerdown',onDocPointer,true);return}
    if(!wadah.contains(ev.target))tutup();
  };
  document.addEventListener('pointerdown',onDocPointer,true);
  Object.defineProperty(wadah,'value',{get:()=>terpilih,set:v=>pilih(v||'')});
  return wadah;
}
/* ===== Sekali ketuk pada nama pemegang → Kartu ID anggota =====
   Nama pemegang pada baris adalah tombol teks untuk SEMUA pengguna:
   sekali ketuk membuka Kartu ID/halaman detail anggota itu (lewat
   openMember, sama seperti mengetuk kartu di Daftar Anggota).
   Ketukan dibedakan dari seret/gulir seperti pola aplikasi: tekanan
   yang BERGERAK lebih dari 10px atau menahan lebih dari ±600 ms
   MEMBATALKAN niat ketuk (gerakan itu milik seret tekan-lama baris /
   gulir halaman), dan klik susulan dari ketukan yang sama ditekan
   supaya kartu tidak terbuka dua kali. Ketukan dari papan ketik
   (Enter/Spasi pada tombol terfokus) tetap membuka kartu. */
function pasangKetukSekali(el,aksi){
  let startX=0,startY=0,startT=0,batal=false,baruSaja=false;
  el.addEventListener('pointerdown',ev=>{
    if(ev.button!=null&&ev.button>0)return;
    startX=ev.clientX;startY=ev.clientY;startT=Date.now();batal=false;
  });
  el.addEventListener('pointermove',ev=>{
    if(Math.hypot(ev.clientX-startX,ev.clientY-startY)>10)batal=true;
  });
  el.addEventListener('pointerup',()=>{
    if(batal||Date.now()-startT>600)return;
    baruSaja=true;
    setTimeout(()=>{baruSaja=false},350);
    aksi();
  });
  el.addEventListener('click',ev=>{
    if(baruSaja){ev.preventDefault();return}
    aksi();
  });
}
/* ===== Panel PENGATURAN dapukan (dari tombol gerigi) =====
   Menekan tombol gerigi di ujung kanan baris (khusus Pengurus & Admin
   Utama) membuka panel ini tepat DI BAWAH barisnya: isian Nama
   Dapukan, pemilih Pemegang Dapukan (combobox anggota yang sama,
   dengan baris '— Tanpa pemegang —'), tombol Simpan, dan tombol
   Hapus dapukan dengan konfirmasi tegas (dapukan puncak tidak bisa
   dihapus, jadi tombolnya tidak tampil untuk baris puncak). Panel
   tertutup otomatis sesudah simpan/hapus berhasil, atau saat pengguna
   menekan bidang di luar panel — tanpa tombol X. Menekan gerigi yang
   sama sekali lagi juga menutup panel (gerigi dikecualikan dari
   penutup-klik-luar supaya kedua jalur tidak saling membatalkan). */
function orgPanelPengaturan(nodes,node){
  const current=pemegangJabatan(node);
  const inputNama=h('input',{type:'text',class:'org-panel-input',value:node.nama,maxlength:'60','aria-label':'Nama dapukan'});
  const picker=susunanPilihAnggota(current?current.id:'');
  const anakPanel=[
    h('b',{class:'org-set-judul'},'Pengaturan Dapukan'),
    h('div',{class:'org-field-row'},
      h('div',{class:'org-field-cell'},
        h('label',{class:'org-panel-label'},'Dapukan'),
        inputNama),
      h('div',{class:'org-field-cell'},
        h('label',{class:'org-panel-label'},'Nama'),
        picker)),
    h('div',{class:'org-panel-actions'},
      h('button',{type:'button',class:'btn s',onclick:async()=>{
        const nama=inputNama.value.trim();
        if(!nama){alert('Nama dapukan tidak boleh kosong.');return}
        try{
          await simpanPengaturanDapukan(node.id,nama,picker.value||'');
          S.susunanInline=null;render();
        }catch(error){console.error(error);alert('Gagal menyimpan pengaturan dapukan: '+(error.message||'periksa koneksi'))}
      }},'Simpan'),
      node.induk!==null?h('button',{type:'button',class:'btn s org-panel-hapus',onclick:async()=>{
        const anak2=susunanAnak(nodes,node.id);
        const pesan='Hapus dapukan "'+node.nama+'"?'+(anak2.length?' '+anak2.length+' dapukan di bawahnya akan naik ke dapukan di atasnya ("'+(susunanCari(nodes,node.induk)||{}).nama+'").':'')+' Pemegangnya menjadi tidak menjabat.';
        if(!confirm(pesan))return;
        try{await hapusJabatan(node.id);S.susunanInline=null;render()}
        catch(error){console.error(error);alert('Gagal menghapus dapukan: '+(error.message||'periksa koneksi'))}
      }},icon('trash',14),h('span',{},'Hapus Dapukan')):null)
  ];
  const panel=h('div',{class:'org-row-panel','data-panel-for':node.id},...anakPanel);
  /* Tekan di luar panel = tutup panel tanpa mengubah apa pun
     (pendengar membersihkan dirinya sendiri begitu panel terlepas
     dari dokumen karena gambar ulang). Tombol gerigi dikecualikan:
     kliknya sendiri yang membuka/menutup panel. */
  const onDocPointer=ev=>{
    if(!panel.isConnected){document.removeEventListener('pointerdown',onDocPointer,true);return}
    if(panel.contains(ev.target))return;
    if(ev.target&&ev.target.closest&&ev.target.closest('.org-gear-btn'))return;
    document.removeEventListener('pointerdown',onDocPointer,true);
    if(S.susunanInline&&S.susunanInline.jenis==='atur'&&S.susunanInline.id===node.id){S.susunanInline=null;render()}
  };
  setTimeout(()=>document.addEventListener('pointerdown',onDocPointer,true),60);
  return panel;
}
/* Formulir tambah dapukan INLINE di kaki kartu sebuah kelompok:
   hanya nama dapukan + pemegang (combobox anggota) + Simpan/Batal —
   tanpa pemilih acuan dan tanpa pilihan letak. Dapukan baru masuk
   sebagai saudara paling bawah di kelompok kartu ini. */
function orgTambahInline(grup){
  const input=h('input',{type:'text',maxlength:'60',placeholder:'Nama dapukan baru'});
  const selPemegang=susunanPilihAnggota('');
  return h('div',{class:'org-tambah-inline'},
    h('div',{class:'org-field-row'},
      h('div',{class:'org-field-cell'},
        h('label',{class:'org-panel-label'},'Dapukan'),
        input),
      h('div',{class:'org-field-cell'},
        h('label',{class:'org-panel-label'},'Nama'),
        selPemegang)),
    h('div',{class:'fl'},
      h('button',{class:'btn s',onclick:async()=>{
        const nama=input.value.trim();
        if(!nama){alert('Isi nama dapukan baru terlebih dahulu.');return}
        try{await tambahDapukanBaru(nama,grup.sasaran,selPemegang.value||'');S.susunanInline=null;render()}
        catch(error){console.error(error);alert('Gagal menambah dapukan: '+(error.message||'periksa koneksi'))}
      }},'Simpan'),
      h('button',{class:'btn s',onclick:tutupInlineSusunan},'Batal')));
}

/* ===== SUSUNAN KEPENGURUSAN BERBASIS TABEL =====
   Tampilan hierarki (Bagan) sudah dihapus: halaman Kepengurusan kini
   langsung menampilkan tabel. Data pohon dapukan tetap dipakai di
   belakang layar untuk pengelompokan dan urutan tampil.
   Tiap kelompok tampil sebagai KARTU TABEL TERSENDIRI yang terpisah:
   kelompok pertama berlabel tersimpan (bawaan 'Pengurus Inti') berisi
   dapukan puncak beserta anak-anak langsungnya; sesudah itu satu
   kelompok per dapukan yang mempunyai bawahan, dengan nama dapukan itu
   sebagai kepala kelompok; terakhir kelompok-kelompok tambahan buatan
   admin. Semua baris RATA SEJAJAR (tanpa indentasi dan tanpa garis
   pemandu) dan SEMINIMAL mungkin: isinya hanya nama dapukan, nama
   pemegang, dan wilayah pemegang. */
/* Kepala kelompok: pemisah ringan antar kelompok pada tabel. Bagi admin
   tulisannya bisa disunting langsung lewat ikon pensil di sampingnya:
   kepala kelompok puncak menyunting label tersimpan 'labelKelompokPuncak',
   kepala kelompok cabang menyunting nama dapukan induknya (jalur ganti
   nama yang sama, supaya baris dan data tetap seirama), dan kepala
   kelompok TAMBAHAN menyunting nama kelompok itu di daftar 'kelompok'.
   Kelompok tambahan juga punya tombol hapus kecil di kepalanya — hanya
   berfungsi bila kelompoknya sudah kosong. */
function orgKepalaKelompok(grup){
  const terisi=grup.items.filter(n=>!!pemegangJabatan(n)).length;
  const kosong=grup.items.length-terisi;
  const subParts=[grup.items.length+' dapukan'];
  if(kosong)subParts.push(kosong+' belum terisi');
  else subParts.push('semua terisi');
  if(S.admin&&S.susunanLabelEdit&&S.susunanLabelEdit===grup.kunciEdit){
    const input=h('input',{type:'text',class:'org-group-edit-input',value:grup.nama,maxlength:'60','aria-label':'Tulisan kepala kelompok'});
    const simpan=async()=>{
      const teks=input.value.trim();
      if(!teks){alert('Tulisan kepala kelompok tidak boleh kosong.');return}
      try{
        if(grup.nodeId)await gantiNamaJabatan(grup.nodeId,teks);
        else if(grup.jenis==='kel')await gantiNamaKelompok(grup.kelompokId,teks);
        else await simpanLabelKelompokPuncak(teks);
        S.susunanLabelEdit=null;render();
      }catch(error){console.error(error);alert('Gagal menyimpan tulisan kepala kelompok: '+(error.message||'periksa koneksi'))}
    };
    input.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();simpan()}else if(ev.key==='Escape'){S.susunanLabelEdit=null;render()}});
    setTimeout(()=>{if(input.isConnected){input.focus();input.select()}},0);
    return h('div',{class:'org-group-head'},
      h('span',{class:'org-group-ic','aria-hidden':'true'},icon('team',20)),
      h('div',{class:'org-group-edit'},input,
        h('button',{class:'btn s',onclick:simpan},'Simpan'),
        h('button',{class:'btn s',onclick:()=>{S.susunanLabelEdit=null;render()}},'Batal')));
  }
  return h('div',{class:'org-group-head'},
    h('span',{class:'org-group-ic','aria-hidden':'true'},icon('team',20)),
    h('div',{class:'org-group-head-main'},
      h('h2',{class:'org-group-heading'},grup.nama),
      h('p',{class:'org-group-sub'},subParts.join(' • '))),
    S.admin?h('button',{class:'org-group-edit-btn',title:'Ubah tulisan kepala kelompok ini','aria-label':'Ubah tulisan kepala kelompok '+grup.nama,onclick:()=>{S.susunanLabelEdit=grup.kunciEdit;render()}},icon('edit',15)):null,
    S.admin&&grup.jenis==='kel'?h('button',{class:'org-icon-btn org-icon-btn-danger org-group-del',title:'Hapus kelompok ini (hanya bila kosong)','aria-label':'Hapus kelompok '+grup.nama+' (hanya bila kosong)',onclick:async()=>{
      if(grup.items.length){alert('Kelompok "'+grup.nama+'" masih berisi '+grup.items.length+' dapukan. Kosongkan dulu kelompok ini — buka pengaturan dapukannya lewat tombol gerigi di barisnya lalu pilih Hapus Dapukan — sebelum kelompok bisa dihapus.');return}
      if(!confirm('Hapus kelompok "'+grup.nama+'"? Kartu kelompok kosong ini akan hilang dari tabel.'))return;
      try{
        const ok=await hapusKelompok(grup.kelompokId);
        if(!ok){alert('Kelompok ini masih berisi dapukan. Kosongkan dulu sebelum dihapus.');return}
        if(S.susunanLabelEdit===grup.kunciEdit)S.susunanLabelEdit=null;
        if(S.susunanInline&&S.susunanInline.kunci===grup.kunciEdit)S.susunanInline=null;
        render();
      }catch(error){console.error(error);alert('Gagal menghapus kelompok: '+(error.message||'periksa koneksi'))}
    }},icon('trash',15)):null,
    h('span',{class:'org-group-count'},terisi+'/'+grup.items.length+' terisi'));
}
/* ===== Geser urutan dapukan dengan TEKAN LAMA pada baris =====
   Tidak ada lagi pegangan '⠿': admin menekan dan menahan baris
   dapukan (±450 ms tanpa bergerak) sampai baris terangkat masuk mode
   seret, lalu menggesernya ke atas/bawah di dalam KELOMPOK TAMPIL-nya
   sendiri sambil tetap menekan, dan melepas untuk menjatuhkan. Selama
   menyeret, baris mengikuti jari/kursor (transform) dan baris tujuan
   ditandai garis sisip di tepi atas/bawahnya. Saat dilepas di posisi
   baru, urutan disimpan otomatis lewat susunanAturUrutanGrup lalu
   halaman digambar ulang.
   Bedakan dengan gulir halaman: sentuhan yang BERGERAK sebelum batas
   tekan lama tercapai membatalkan niat seret dan halaman bergulir
   seperti biasa; sesudah mode seret aktif, gerakan menggeser baris
   (gulir dicegah lewat pendengar touchmove non-pasif). Tekan lama
   pada nama pemegang (tombol teks ke Kartu ID), pada tombol gerigi,
   atau pada panel/field yang sedang terbuka tidak memicu seret, dan
   melepas jauh di luar kelompok atau membatalkan sentuhan tidak
   mengubah urutan. */
function orgPasangSeretTekanLama(rowEl,node,nodes){
  rowEl.addEventListener('pointerdown',ev=>{
    if(ev.button!=null&&ev.button>0)return;
    if(ev.target&&ev.target.closest&&ev.target.closest('button,a,input,select,textarea,[contenteditable="true"]'))return;
    const table=rowEl.closest('.org-table');
    if(!table)return;
    const grup=susunanSaudaraKelompok(nodes,node);
    if(grup.length<2)return;
    const rows=grup.map(n=>table.querySelector('.org-row-v2[data-node-id="'+n.id+'"]')).filter(Boolean);
    if(rows.length!==grup.length)return;
    const startIdx=rows.indexOf(rowEl);
    if(startIdx<0)return;
    const pid=ev.pointerId;
    const startX=ev.clientX,startY=ev.clientY;
    const rects=rows.map(r=>r.getBoundingClientRect());
    const minDy=rects[0].top-rects[startIdx].top;
    const maxDy=rects[rects.length-1].bottom-rects[startIdx].bottom;
    let aktif=false,targetIdx=startIdx,selesai=false,timer=null;
    const bersih=()=>{
      rowEl.classList.remove('org-row-dragging');
      rowEl.style.transform='';
      rows.forEach(r=>r.classList.remove('org-drop-above','org-drop-below'));
    };
    const cegahGulir=e=>{if(aktif)e.preventDefault()};
    const lepas=()=>{
      if(timer){clearTimeout(timer);timer=null}
      document.removeEventListener('pointermove',onMove);
      document.removeEventListener('pointerup',onUp);
      document.removeEventListener('pointercancel',onUp);
      document.removeEventListener('touchmove',cegahGulir);
    };
    const onMove=e=>{
      if(e.pointerId!==pid||selesai)return;
      if(!aktif){
        /* Bergerak sebelum tekan lama matang = niat menggulir:
           batalkan seret, biarkan halaman bergulir seperti biasa. */
        if(Math.hypot(e.clientX-startX,e.clientY-startY)>10){selesai=true;lepas()}
        return;
      }
      e.preventDefault();
      const dy=Math.max(minDy,Math.min(maxDy,e.clientY-startY));
      rowEl.style.transform='translateY('+dy+'px)';
      /* Indeks tujuan: baris pertama yang titik tengahnya dilewati oleh
         titik tengah baris yang diseret. */
      const tengah=rects[startIdx].top+rects[startIdx].height/2+dy;
      let t=rows.length-1;
      for(let i=0;i<rows.length;i++){
        if(tengah<rects[i].top+rects[i].height/2){t=i;break}
      }
      targetIdx=t;
      rows.forEach((r,i)=>{
        r.classList.toggle('org-drop-above',i===targetIdx&&targetIdx<startIdx);
        r.classList.toggle('org-drop-below',i===targetIdx&&targetIdx>startIdx);
      });
    };
    const onUp=async e=>{
      if(e.pointerId!==pid||selesai)return;
      selesai=true;
      lepas();
      const t=targetIdx,pernahAktif=aktif;
      bersih();
      if(!pernahAktif)return;
      /* Batal: sentuhan dibatalkan sistem, atau dilepas jauh di luar
         kelompok — urutan tidak berubah, gambar ulang untuk
         mengembalikan tampilan baris seperti semula. */
      const batal=e.type==='pointercancel'||e.clientY<rects[0].top-24||e.clientY>rects[rects.length-1].bottom+24;
      if(batal){render();return}
      if(t===startIdx)return;
      const idsBaru=grup.map(n=>n.id);
      const pindah=idsBaru.splice(startIdx,1)[0];
      idsBaru.splice(t,0,pindah);
      try{await susunanAturUrutanGrup(grup,idsBaru)}
      catch(error){console.error(error);alert('Gagal menyimpan urutan baru: '+(error.message||'periksa koneksi'))}
      render();
    };
    timer=setTimeout(()=>{
      timer=null;
      if(selesai)return;
      aktif=true;
      rowEl.classList.add('org-row-dragging');
      if(navigator.vibrate){try{navigator.vibrate(15)}catch(_){}}
    },450);
    document.addEventListener('pointermove',onMove);
    document.addEventListener('pointerup',onUp);
    document.addEventListener('pointercancel',onUp);
    document.addEventListener('touchmove',cegahGulir,{passive:false});
  });
}
/* ===== Baris dapukan: blok nama bertumpuk, wilayah, gerigi =====
   Isi baris: SATU blok nama bertumpuk — nama dapukan kecil berwarna
   hijau lembut (#1f7a4d) DI ATAS nama pemegang yang bold hitam —
   lalu wilayah pemegang (mengikuti pemegang terpilih; kosong → '—'),
   dan — khusus Pengurus & Admin Utama — tombol GERIGI kecil di ujung
   kanan untuk membuka panel pengaturan baris itu
   (orgPanelPengaturan). Nama TIDAK lagi diketuk untuk mengedit:
   sekali ketuk pada nama PEMEGANG membuka Kartu ID anggota itu
   untuk semua pengguna (bila dapukan belum ada pemegangnya, nama
   tampil sebagai teks biasa dan ketukan tidak membuka apa pun). */
function orgRow(nodes,node){
  const member=pemegangJabatan(node);
  const depth=susunanKedalaman(nodes,node);
  const wilayahTampil=member?memberRegion(member):'';
  const dapukanEl=h('span',{class:'org-dapukan-name',title:node.nama},node.nama);
  let pemegangEl;
  if(member){
    pemegangEl=h('button',{type:'button',class:'org-holder-link org-holder-name',title:'Lihat kartu anggota '+(member.nama||''),'aria-label':'Lihat kartu anggota '+(member.nama||'anggota')},member.nama||'Nama belum diisi');
    pasangKetukSekali(pemegangEl,()=>{if(typeof openMember==='function')openMember(member,'susunan')});
  }else{
    pemegangEl=h('span',{class:'org-holder-name org-holder-empty'},'Belum ditetapkan');
  }
  const panelTerbuka=S.admin&&S.susunanInline&&S.susunanInline.jenis==='atur'&&S.susunanInline.id===node.id;
  const anakBaris=[
    h('div',{class:'org-c-blok'},
      h('div',{class:'org-c-dapukan'},dapukanEl),
      h('div',{class:'org-c-nama'},pemegangEl)),
    h('div',{class:'org-c-wilayah'},
      wilayahTampil
        ?h('span',{class:'org-wilayah-badge'},h('i',{class:'org-wilayah-dot',style:'background:'+regionColor(wilayahTampil),'aria-hidden':'true'}),wilayahTampil)
        :h('span',{class:'org-kontak-none'},'—'))
  ];
  if(S.admin){
    anakBaris.push(h('div',{class:'org-c-aksi'},
      h('button',{type:'button',class:'org-icon-btn org-gear-btn'+(panelTerbuka?' on':''),title:'Pengaturan dapukan '+node.nama,'aria-label':'Pengaturan dapukan '+node.nama,'aria-expanded':String(!!panelTerbuka),onclick:()=>{
        S.susunanInline=panelTerbuka?null:{jenis:'atur',id:node.id};
        render();
      }},icon('gear',15))));
  }
  const rowClass='org-row org-row-v2'
    +(depth===0?' org-row-root':'')
    +(member?'':' org-row-vacant-row')
    +(S.admin?' org-row-admin':'');
  const rowEl=h('div',{class:rowClass,'data-depth':String(depth),'data-node-id':node.id},...anakBaris);
  /* Pengelola menggeser urutan baris ini dengan TEKAN LAMA pada
     barisnya (baris puncak tidak bisa digeser); pendengar seret
     mengabaikan ketukan pada tombol/field, jadi tidak tertukar
     dengan ketuk nama (ke Kartu ID) maupun tombol gerigi. */
  if(S.admin&&node.induk!==null)orgPasangSeretTekanLama(rowEl,node,nodes);
  return rowEl;
}
/* Kelompok-kelompok tampil pada tabel: kelompok puncak (label
   tersimpan), satu kelompok cabang per dapukan yang mempunyai bawahan,
   lalu kelompok TAMBAHAN buatan admin — masing-masing tampil sebagai
   KARTU TABEL TERSENDIRI yang terpisah. Tiap kelompok membawa
   'sasaran' tambah dapukannya sendiri (induk + kelompokId). */
function orgKelompokTampil(nodes){
  const root=susunanAkar(nodes);
  if(!root)return [];
  const groups=[{nama:labelKelompokPuncak(),kunciEdit:'puncak',jenis:'puncak',nodeId:null,kelompokId:'',sasaran:{induk:root.id,kelompokId:''},items:[root,...susunanAnak(nodes,root.id).filter(n=>susunanKunciKelompok(nodes,n)==='puncak')]}];
  const walk=node=>{
    susunanAnak(nodes,node.id).forEach(k=>{
      const kids=susunanAnak(nodes,k.id).filter(n=>susunanKunciKelompok(nodes,n)==='cabang:'+k.id);
      if(kids.length){
        groups.push({nama:k.nama,kunciEdit:'cabang:'+k.id,jenis:'cabang',nodeId:k.id,kelompokId:'',sasaran:{induk:k.id,kelompokId:''},items:kids});
      }
      walk(k);
    });
  };
  walk(root);
  susunanKelompok().forEach(k=>{
    groups.push({nama:k.nama,kunciEdit:'kel:'+k.id,jenis:'kel',nodeId:null,kelompokId:k.id,sasaran:{induk:root.id,kelompokId:k.id},items:nodes.filter(n=>susunanKunciKelompok(nodes,n)==='kel:'+k.id).sort((a,b)=>a.urutan-b.urutan)});
  });
  return groups;
}
function orgTabel(nodes){
  const root=susunanAkar(nodes);
  if(!root)return h('p',{class:'warn'},'Susunan kepengurusan belum tersedia.');
  const groups=orgKelompokTampil(nodes);
  const groupEls=groups.map((grup,gi)=>{
    const kepalaBaris=[h('span',{},'Dapukan / Nama'),h('span',{},'Wilayah')];
    if(S.admin)kepalaBaris.push(h('span',{class:'org-head-aksi','aria-hidden':'true'},''));
    const anakTabel=[h('div',{class:'org-row org-row-head org-row-head-v2'+(S.admin?' org-row-admin':'')},...kepalaBaris)];
    grup.items.forEach(item=>{
      anakTabel.push(orgRow(nodes,item));
      /* Panel pengaturan baris ini (dari tombol gerigi) tampil tepat
         di bawah barisnya, di dalam kartu kelompok yang sama. */
      if(S.admin&&S.susunanInline&&S.susunanInline.jenis==='atur'&&S.susunanInline.id===item.id){
        anakTabel.push(orgPanelPengaturan(nodes,item));
      }
    });
    if(!grup.items.length){
      anakTabel.push(h('p',{class:'org-group-empty'},S.admin?'Kelompok ini masih kosong. Tambahkan dapukan lewat tombol + di bawah kartu ini.':'Kelompok ini masih kosong.'));
    }
    /* Kaki kartu kelompok ini: formulir tambah inline bila sedang
       terbuka; selain itu tombol tambah milik kartu ini — HANYA ikon
       '+' tanpa teks, RATA KANAN (fungsi dijelaskan title/aria). */
    if(S.admin){
      if(S.susunanInline&&S.susunanInline.jenis==='tambah'&&S.susunanInline.kunci===grup.kunciEdit){
        anakTabel.push(h('div',{class:'org-table-foot org-table-foot-form'},orgTambahInline(grup)));
      }else{
        anakTabel.push(h('div',{class:'org-table-foot'},
          h('button',{class:'btn org-add-btn org-plus-btn',title:'Tambah dapukan baru di kelompok ini','aria-label':'Tambah dapukan baru di kelompok ini',onclick:()=>toggleTambahSusunan(grup.kunciEdit)},icon('plus',16))));
      }
    }
    /* Tiap kelompok mendapat kelas palet pastel berputar (org-pal-0..4)
       supaya warna kepala kelompok dan baris-barisnya berbeda dari
       kelompok lain dan mudah dibedakan sekilas. */
    return h('section',{class:'org-table-group org-pal org-pal-'+(gi%5)},
      orgKepalaKelompok(grup),
      h('div',{class:'org-table'+(S.admin?' org-table-admin':'')},...anakTabel));
  });
  const parts=[...groupEls];
  /* Paling bawah halaman: tombol membuat kartu kelompok baru (admin)
     — HANYA ikon '+' tanpa teks, RATA KANAN. */
  if(S.admin){
    parts.push(h('div',{class:'org-add-group-wrap'},
      h('button',{class:'btn org-add-group-btn org-plus-btn',title:'Tambah kartu kelompok baru','aria-label':'Tambah kartu kelompok baru',onclick:async()=>{
        try{await tambahKelompokBaru();render()}
        catch(error){console.error(error);alert('Gagal menambah kelompok: '+(error.message||'periksa koneksi'))}
      }},icon('plus',16))));
  }
  return h('div',{class:'org-table-wrap'},...parts);
}
/* Halaman Kepengurusan: langsung menampilkan susunan berbasis tabel
   (tanpa pemilih Bagan/Tabel dan tanpa tampilan hierarki). Bagian atas
   halaman hanya judul, lalu langsung kartu-kartu kelompok — tidak ada
   ringkasan angka dan tidak ada tombol susunan awal. Pengaturan tiap
   dapukan (Pengurus & Admin Utama) lewat tombol GERIGI kecil di ujung
   kanan barisnya, yang membuka panel di bawah baris (nama dapukan,
   pemegang, Simpan, Hapus). Sekali ketuk nama pemegang membuka Kartu
   ID anggota itu untuk semua pengguna. Tekan lama pada baris
   menggeser urutannya. Tombol tambah dapukan (kaki tiap kartu) dan
   tambah kelompok (dasar halaman) hanya ikon '+' rata kanan. Ikon
   pensil pada tiap kepala kelompok mengubah tulisannya. */
function vSusunan(){
  const nodes=susunanSimpul();
  const out=[h('h1',{},'Kepengurusan'),guard()];
  out.push(orgTabel(nodes));
  return out;
}
