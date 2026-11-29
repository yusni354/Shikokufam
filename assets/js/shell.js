/* Perilaku kerangka: menu samping, tombol pengaturan admin, navigasi go() */
function isAdminSettingsView(){return ADMIN_MENU.some(([view])=>view===S.view)}
function syncAdminTheme(){
  document.body.classList.toggle('admin-dark',S.mainAdmin&&(S.adminMenuOpen||isAdminSettingsView()));
  $('#st').setAttribute('aria-expanded',String(S.adminMenuOpen));
}
/* Bawaan arsip Tahun+Bulan halaman Kegiatan: setiap kali halaman
   Kegiatan DIBUKA, pemilihnya menunjuk BULAN & TAHUN BERJALAN (tanggal
   perangkat hari ini) — bukan bulan kegiatan paling baru/terlama.
   Diterapkan di sini, pada saat masuk halaman lewat go() (dan pada
   pemulihan halaman terakhir sesudah muat ulang), BUKAN di dalam
   gambar ulang: selama pengguna masih di halaman itu, pilihan bulan/
   tahunnya lewat pemilih berjalan seperti biasa dan tidak di-reset
   oleh render. Meninggalkan halaman lalu kembali → bawaan bulan
   berjalan lagi. */
function bawaanArsipKegiatan(){const kini=new Date();S.kegiatanTahun=kini.getFullYear();S.kegiatanBulan=kini.getMonth()+1}
/* Bawaan arsip Tahun+Bulan halaman Ringkasan & Laporan: aturan yang
   sama seperti halaman Kegiatan — setiap kali halaman itu DIBUKA,
   pemilih Tahun + Bulan (ruangan Kegiatan dan pemilih tahun di kepala
   halaman) menunjuk BULAN & TAHUN BERJALAN hari ini, bukan bulan
   paling baru yang ada kegiatannya. Diterapkan saat masuk halaman
   lewat go() dan saat pemulihan halaman sesudah muat ulang, bukan di
   dalam gambar ulang: berpindah bulan/tahun/ruangan selama masih di
   halaman tidak di-reset; keluar lalu kembali → bulan berjalan lagi. */
function bawaanArsipRingkasan(){const kini=new Date();S.ringkasanTahun=kini.getFullYear();S.ringkasanBulan=kini.getMonth()+1}
/* ===== Saklar tampil/sembunyi menu drawer (khusus ADMIN UTAMA) =====
   Keadaan tiap menu disimpan sebagai dokumen {id:'menu_aktif'} di
   koleksi 'pengaturan': isinya peta idMenu -> boolean (true = tampil).
   Bawaan semua menu tampil (id yang belum tercatat dianggap menyala).
   Menu 'landing' (Home) tidak pernah bisa dimatikan: ia pintu masuk
   aplikasi. Admin utama selalu melihat semua menu beserta saklarnya
   (menu mati tampil redup bertanda Nonaktif); Pengurus & Anggota tidak
   melihat saklar, tidak melihat menu yang dimatikan, dan halaman menu
   itu pun tidak bisa mereka buka (penjagaan di go() dan render()). */
function menuAktifUntuk(view){
  if(view==='landing')return true;
  if(!S.menuAktif)return true;
  return S.menuAktif[view]!==false;
}
function subscribeMenuAktif(){
  if(!S.db)return ()=>{};
  try{
    return S.db.collection('pengaturan').onSnapshot(snap=>{
      const doc=(snap.docs||[]).find(d=>d.id==='menu_aktif');
      const data=doc&&typeof doc.data==='function'?doc.data():null;
      const next={};
      /* Hanya id menu yang masih ada di ALL yang disimpan: id menu
         yang fiturnya sudah dihapus (entri hantu di dokumen lama)
         dibuang di sini supaya tidak merusak daftar menu. */
      const idMenuDikenal=new Set(ALL.map(x=>x[0]));
      if(data)Object.keys(data).forEach(k=>{if(typeof data[k]==='boolean'&&idMenuDikenal.has(k))next[k]=data[k]});
      /* Dokumen tetangga 'menu_urutan' dibaca dari potret yang sama:
         urutan menu hasil seretan admin utama (lihat urutkanMenu). */
      const docU=(snap.docs||[]).find(d=>d.id==='menu_urutan');
      const dataU=docU&&typeof docU.data==='function'?docU.data():null;
      const urutanBaru=Array.isArray(dataU&&dataU.urutan)?dataU.urutan.filter(v=>typeof v==='string'&&idMenuDikenal.has(v)):[];
      let berubah=false;
      if(JSON.stringify(next)!==JSON.stringify(S.menuAktif||{})){S.menuAktif=next;berubah=true}
      if(JSON.stringify(urutanBaru)!==JSON.stringify(S.menuUrutan||[])){S.menuUrutan=urutanBaru;berubah=true}
      if(berubah)renderDariData();
    },error=>{console.error('Pengaturan tampil menu gagal dimuat:',error)});
  }catch(error){console.error('Pengaturan tampil menu gagal dimuat:',error);return ()=>{}}
}
async function aturMenuAktif(view,aktif){
  if(!S.mainAdmin||view==='landing')return;
  const sebelum={...(S.menuAktif||{})};
  S.menuAktif={...sebelum,[view]:!!aktif};
  render();
  if(!S.db)return;
  try{
    await S.db.collection('pengaturan').doc('menu_aktif').set({...S.menuAktif,at:Date.now()});
  }catch(e){
    console.error(e);
    S.menuAktif=sebelum;
    alert('Gagal menyimpan pengaturan menu: '+(e.message||'periksa koneksi'));
    render();
  }
}
/* ===== Urutan menu drawer (diatur ADMIN UTAMA dengan tekan lama) =====
   Urutan id menu disimpan sebagai dokumen {id:'menu_urutan', urutan:[...]}
   di koleksi 'pengaturan' yang sama, jadi berlaku untuk SELURUH
   pengguna: Pengurus & Anggota melihat drawer dalam urutan hasil
   pengaturan admin utama, tetapi tidak bisa mengubahnya. Home
   ('landing') selalu menempel di posisi teratas dan tidak ikut
   bergeser. Urutan bawaan adalah urutan ALL di constants.js; id yang
   belum tercatat (menu baru di masa depan) muncul sesudah id yang
   tercatat, mengikuti urutan bawaannya relatif terhadap sesama id baru. */
function urutkanMenu(daftar){
  const urutan=Array.isArray(S.menuUrutan)?S.menuUrutan:[];
  const idxBawaan=new Map(daftar.map((x,i)=>[x[0],i]));
  const kunci=x=>{
    if(x[0]==='landing')return -1;
    const i=urutan.indexOf(x[0]);
    return i>=0?i:urutan.length+(idxBawaan.get(x[0])||0);
  };
  return daftar.slice().sort((a,b)=>kunci(a)-kunci(b));
}
async function simpanMenuUrutan(urutanBaru){
  if(!S.mainAdmin)return;
  const sebelum=Array.isArray(S.menuUrutan)?S.menuUrutan.slice():[];
  S.menuUrutan=urutanBaru.slice();
  render();
  if(!S.db)return;
  try{
    await S.db.collection('pengaturan').doc('menu_urutan').set({urutan:S.menuUrutan.slice(),at:Date.now()});
  }catch(e){
    console.error(e);
    S.menuUrutan=sebelum;
    alert('Gagal menyimpan urutan menu: '+(e.message||'periksa koneksi'));
    render();
  }
}
/* ===== Geser posisi menu drawer: TEKAN LAMA lalu SERET (admin utama) =====
   Pola isyarat yang sama seperti baris Kepengurusan: tekan dan tahan
   item menu (±450 ms tanpa bergerak) sampai item terangkat masuk mode
   seret, lalu geser ke atas/bawah melewati menu lain; melepas
   menjatuhkan item di posisi baru dan urutan tersimpan otomatis.
   Gerakan sebelum tekan lama matang (termasuk gerakan menyamping)
   berarti niat menggulir drawer: seret dibatalkan dan drawer bergulir
   seperti biasa. Sesudah mode seret aktif, gulir dicegah lewat
   pendengar touchmove non-pasif. Tekan lama pada saklar on/off di
   dalam item tidak memicu seret (saklar adalah tombol), dan klik sisa
   yang mengikuti lepasnya seret DITELAN satu kali (penjaga
   menuSeretSelesaiPada di bawah) supaya item tidak ikut membuka
   halamannya. Pengurus & Anggota tidak mendapat pendengar ini sama
   sekali: renderDrawer hanya memasangnya untuk admin utama.
   PERBAIKAN (tekan lama drawer dilaporkan tidak pernah bekerja):
   item menu adalah TAUTAN <a href="#">, dan peramban mengambil alih
   gestur tekan lama pada tautan SEBELUM timer 450 ms matang —
   di Android Chrome & Safari iOS muncul menu konteks / callout
   tautan (memicu pointercancel, mode seret batal diam-diam), dan
   dengan mouse gerakan pertama memulai seret tautan bawaan
   (dragstart). Baris Kepengurusan tidak terkena karena barisnya
   <div> dengan -webkit-touch-callout:none. Jadi di sini: atribut
   draggable=false dipasang renderDrawer, dragstart selalu dicegah,
   menu konteks dicegah selama ada tekanan yang berlangsung, label
   item tidak bisa diseleksi / dipanggil callout-nya (CSS #dr a),
   dan saat mode seret matang item menangkap pointer
   (setPointerCapture) supaya pointermove/up tetap sampai walau
   jari atau kursor bergerak cepat keluar dari item. */
let menuSeretSelesaiPada=0;
document.addEventListener('click',e=>{
  if(menuSeretSelesaiPada&&Date.now()-menuSeretSelesaiPada<600){
    const dr=document.getElementById('dr');
    if(dr&&dr.contains(e.target)){
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      menuSeretSelesaiPada=0;
    }
  }
},true);
function pasangSeretMenu(el){
  /* Penjaga gestur bawaan tautan (lihat catatan PERBAIKAN di atas):
     seret tautan bawaan selalu dimatikan pada item ini, dan menu
     konteks tekan lama dicegah selama ada tekanan yang berlangsung
     pada item — keduanya adalah pembatal diam-diam mode seret. */
  let tekanBerlangsung=false;
  el.addEventListener('dragstart',e=>e.preventDefault());
  el.addEventListener('contextmenu',e=>{if(tekanBerlangsung)e.preventDefault()});
  el.addEventListener('pointerdown',ev=>{
    if(!S.mainAdmin)return;
    if(ev.button!=null&&ev.button>0)return;
    if(ev.target&&ev.target.closest&&ev.target.closest('button,input,select,textarea,[contenteditable="true"]'))return;
    const dr=document.getElementById('dr');
    if(!dr)return;
    const items=[...dr.querySelectorAll('a[data-menu-view]')].filter(a=>a.getAttribute('data-menu-view')!=='landing');
    if(items.length<2)return;
    const startIdx=items.indexOf(el);
    if(startIdx<0)return;
    tekanBerlangsung=true;
    const pid=ev.pointerId;
    const startX=ev.clientX,startY=ev.clientY;
    const rects=items.map(r=>r.getBoundingClientRect());
    const minDy=rects[0].top-rects[startIdx].top;
    const maxDy=rects[rects.length-1].bottom-rects[startIdx].bottom;
    let aktif=false,targetIdx=startIdx,selesai=false,timer=null;
    const bersih=()=>{
      el.classList.remove('menu-dragging');
      el.style.transform='';
      items.forEach(r=>r.classList.remove('menu-drop-above','menu-drop-below'));
    };
    const cegahGulir=e=>{if(aktif)e.preventDefault()};
    const lepas=()=>{
      tekanBerlangsung=false;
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
           batalkan seret, biarkan drawer bergulir seperti biasa. */
        if(Math.hypot(e.clientX-startX,e.clientY-startY)>10){selesai=true;lepas()}
        return;
      }
      e.preventDefault();
      const dy=Math.max(minDy,Math.min(maxDy,e.clientY-startY));
      el.style.transform='translateY('+dy+'px)';
      /* Indeks tujuan: item pertama yang titik tengahnya dilewati oleh
         titik tengah item yang diseret. */
      const tengah=rects[startIdx].top+rects[startIdx].height/2+dy;
      let t=items.length-1;
      for(let i=0;i<items.length;i++){
        if(tengah<rects[i].top+rects[i].height/2){t=i;break}
      }
      targetIdx=t;
      items.forEach((r,i)=>{
        r.classList.toggle('menu-drop-above',i===targetIdx&&targetIdx<startIdx);
        r.classList.toggle('menu-drop-below',i===targetIdx&&targetIdx>startIdx);
      });
    };
    const onUp=e=>{
      if(e.pointerId!==pid||selesai)return;
      selesai=true;
      lepas();
      const t=targetIdx,pernahAktif=aktif;
      bersih();
      if(!pernahAktif)return;
      /* Klik sisa sesudah seret tidak boleh membuka halaman item ini. */
      menuSeretSelesaiPada=Date.now();
      /* Batal: sentuhan dibatalkan sistem, atau dilepas jauh di luar
         deretan menu — urutan tidak berubah. */
      const batal=e.type==='pointercancel'||e.clientY<rects[0].top-24||e.clientY>rects[rects.length-1].bottom+24;
      if(batal){render();return}
      if(t===startIdx)return;
      /* Susun ulang id yang tampil, lalu gabungkan ke urutan penuh
         saat ini (posisi id yang tidak tampil tidak berubah). */
      const idsTampil=items.map(a=>a.getAttribute('data-menu-view'));
      const pindah=idsTampil.splice(startIdx,1)[0];
      idsTampil.splice(t,0,pindah);
      const urutanPenuh=urutkanMenu(ALL).map(x=>x[0]).filter(id=>id!=='landing');
      let j=0;
      const gabungan=urutanPenuh.map(id=>idsTampil.includes(id)?idsTampil[j++]:id);
      simpanMenuUrutan(gabungan);
    };
    timer=setTimeout(()=>{
      timer=null;
      if(selesai)return;
      aktif=true;
      el.classList.add('menu-dragging');
      /* Tangkap pointer pada item ini: sesudah ditangkap, browser
         tidak lagi mengambil alih sisa gestur untuk menggulir dan
         pointermove/up tetap terkirim walau jari keluar item. */
      try{el.setPointerCapture(pid)}catch(_){}
      if(navigator.vibrate){try{navigator.vibrate(15)}catch(_){}}
    },450);
    document.addEventListener('pointermove',onMove);
    document.addEventListener('pointerup',onUp);
    document.addEventListener('pointercancel',onUp);
    document.addEventListener('touchmove',cegahGulir,{passive:false});
  });
}
/* ===== Riwayat halaman untuk tombol Back perangkat/peramban =====
   Aplikasi ini satu halaman (semua perpindahan lewat go()), jadi
   tanpa entri riwayat peramban tombol Back Android/peramban langsung
   KELUAR aplikasi dari halaman mana pun. Riwayat halaman aplikasi
   sendiri TIDAK disimpan sebagai entri peramban, melainkan sebagai
   daftar nama halaman di riwayatHalamanBack (diisi go()); tumpukan
   peramban hanya memegang entri PENYANGGA (sentinel) di atas entri
   awal dokumen, yang tugasnya menyerap tekanan Back menjadi
   kejadian popstate.

   Pola ini adalah PENYANGGA BANYAK entri (bukan satu sentinel):
   - pasangSentinelBack() menjaga selalu ada BACK_BUFFER entri
     penyangga di tumpukan. Sesudah SETIAP tekanan Back yang
     tertangani, penyangga diisi ulang sampai penuh, jadi tekanan
     berikutnya selalu punya entri untuk dikonsumsi — berapa pun
     banyaknya langkah mundur, sampai Home.
   - Daftar indeks entri penyangga yang diyakini ada di tumpukan
     disimpan di tumpukanIdxBack dan DISINKRONKAN dari state entri
     tujuan setiap popstate, jadi hitungan tidak pernah meleset:
     mendarat di entri penyangga memangkas daftar sampai entri itu;
     mendarat di entri awal/asing mengosongkannya.
   - Alasan penyangga harus BANYAK: Chrome Android punya "intervensi
     manipulasi riwayat" — entri pushState yang dibuat TANPA gestur
     pengguna boleh DILOMPATI peramban saat Back ditekan beruntun
     tanpa sentuhan di antaranya. Dengan satu sentinel, loncatan itu
     menghabiskan tumpukan sekaligus dan tekanan berikutnya keluar
     aplikasi (gejala yang dilaporkan pengguna dua kali: "hanya
     kembali satu halaman, setelah itu tetap keluar"). Dengan
     penyangga banyak, entri yang dilompati hanya mengurangi
     penyangga; peramban tetap mendarat di entri penyangga lain atau
     di entri awal — keduanya memicu popstate, langkah kembali tetap
     berjalan satu langkah, dan penyangga diisi ulang. Peramban
     tidak bisa melompati entri awal dokumen.
   - Penguatan gestur: pendengar pointerdown (di bawah pendengar
     popstate) mengisi ulang penyangga saat pengguna MENYENTUH
     layar. Entri yang dibuat di tengah gestur sungguhan membawa
     aktivasi pengguna, jadi TIDAK bisa dilompati intervensi itu.
   - Di Home tanpa riwayat, tekanan Back pertama masuk SIAGA KELUAR:
     petunjuk "Tekan sekali lagi untuk keluar" tampil, lalu sisa
     tumpukan diloncatkan ke entri awal (history.go) supaya tekanan
     kedua dalam tenggang 2,5 detik benar-benar keluar, seperti
     aplikasi Android biasa. Popstate hasil loncatan itu ditandai
     dan diabaikan. Bila tenggang habis tanpa tekanan kedua,
     penyangga dipasang lagi otomatis dan tekanan berikutnya
     mengulang siaga.
   Semua pemakaian history dibungkus try/catch: lingkungan yang
   memblokir history tidak menimbulkan error, tombol Back cukup
   kembali ke perilaku bawaan peramban. */
const BACK_BUFFER=3;
let riwayatHalamanBack=[],navigasiDariBack=false,backTrapAktif=false,backIdx=0,tumpukanIdxBack=[],backKeluarSiaga=0,backKeluarTimer=null,backHintEl=null,backHintTimer=null,backAbaikanPopstate=false;
/* Dorong SATU entri penyangga. Mengembalikan true bila berhasil;
   gagal (history terblokir) menghentikan pengisian ulang supaya
   tidak berputar tanpa akhir. */
function dorongEntriBack(){
  const idx=backIdx+1;
  try{history.pushState({shikokuBack:1,idx:idx,view:S.view},'')}catch(e){return false}
  backIdx=idx;
  tumpukanIdxBack.push(idx);
  return true;
}
/* Pasang/isi ulang penyangga sampai penuh (BACK_BUFFER entri). */
function pasangSentinelBack(){
  backTrapAktif=true;
  while(tumpukanIdxBack.length<BACK_BUFFER){
    if(!dorongEntriBack())break;
  }
}
/* Loncatkan tumpukan ke entri awal dokumen: dipakai siaga keluar di
   Home supaya tekanan Back berikutnya benar-benar keluar. Popstate
   dari loncatan ini ditandai backAbaikanPopstate dan diabaikan
   pendengar popstate. */
function loncatKeEntriAwalBack(){
  const n=tumpukanIdxBack.length;
  tumpukanIdxBack=[];
  if(!n)return;
  backAbaikanPopstate=true;
  try{history.go(-n)}catch(e){backAbaikanPopstate=false;return}
  /* Jaga-jaga: bila traversal tidak menghasilkan popstate (tumpukan
     ternyata sudah di entri awal), penanda abaikan tidak boleh
     menelan tekanan Back berikutnya. */
  setTimeout(()=>{backAbaikanPopstate=false},500);
}
/* Petunjuk keluar di Home: pil kecil di bawah layar, gaya yang sama
   seperti toast Musyawarah (lihat #back-exit-hint di style.css). */
function tampilkanPetunjukKeluar(){
  if(!backHintEl){
    backHintEl=document.createElement('div');
    backHintEl.id='back-exit-hint';
    backHintEl.textContent='Tekan sekali lagi untuk keluar';
    document.body.appendChild(backHintEl);
  }
  backHintEl.classList.add('s');
  clearTimeout(backHintTimer);
  backHintTimer=setTimeout(()=>{if(backHintEl)backHintEl.classList.remove('s')},2300);
}
function sembunyikanPetunjukKeluar(){clearTimeout(backHintTimer);if(backHintEl)backHintEl.classList.remove('s')}
/* Batalkan siaga keluar (navigasi baru / langkah kembali lain):
   penghitung tenggang berhenti dan petunjuk disembunyikan. Sentinel
   TIDAK dipasang di sini — pemanggil yang memasangnya bila perlu. */
function batalkanSiagaKeluar(){
  if(backKeluarTimer){clearTimeout(backKeluarTimer);backKeluarTimer=null}
  backKeluarSiaga=0;
  sembunyikanPetunjukKeluar();
}
function go(v){const viewSebelumBack=S.view;/* Halaman Pengaturan & Laporan Keamanan khusus ADMIN UTAMA: admin biasa yang somehow memanggilnya diarahkan ke Home, bukan sekadar menunya disembunyikan. */if((v==='pengaturan'||v==='keamanan')&&!S.mainAdmin)v='landing';/* Pesan Grup khusus ADMIN & PENGURUS (S.admin): anggota yang somehow memanggilnya diarahkan ke Home — untuk anggota perpesanan tidak ada sama sekali. */if(v==='pesan'&&!S.admin)v='landing';/* Menu yang dimatikan admin utama tidak bisa dibuka pengguna lain: navigasi langsung ke halamannya terpental ke Home. */if(v!=='landing'&&!S.mainAdmin&&!menuAktifUntuk(v))v='landing';if(v==='peta'&&typeof petaResetKeBawaanAdmin==='function')petaResetKeBawaanAdmin();if(v==='kegiatan'){bawaanArsipKegiatan();/* Masuk halaman Kegiatan dari menu selalu menuju DAFTAR: detail kegiatan adalah sub-tampilan yang hanya dibuka dari kartu dan ditutup lewat tombol Kembali di dalamnya, jadi keadaan detail & absensi dibersihkan di sini (bukan saat kembali dari detail). */S.activityDetail=null;S.absensiEvent=null;S.absensiRegion=null;S.absensiDraft=null;try{sessionStorage.removeItem('shikoku-family:kegiatan-detail')}catch(e){/* storage terblokir: abaikan */}}if(v==='ringkasan')bawaanArsipRingkasan();S.view=v;simpanViewTerakhir(v);/* Pemberitahuan anggota baru: membuka Pengaturan menandai semua catatannya sudah dilihat (angka penanda pada menu Pengaturan hilang; baris yang baru tetap bertanda 'Baru' selama halaman ini terbuka lewat S.notifSorotAt); berpindah ke halaman lain membersihkan sorotan itu. */if(v==='pengaturan'&&typeof tandaiNotifAnggotaBaruDilihat==='function')void tandaiNotifAnggotaBaruDilihat();else if(v!=='pengaturan')S.notifSorotAt=0;/* Catat halaman sebelumnya untuk tombol Back (lihat blok riwayat di atas go()) dan pastikan sentinel terpasang — termasuk sesudah siaga keluar di Home, saat tumpukan sedang kosong. Navigasi yang DIPICU tombol Back sendiri tidak dicatat dan tidak memasang sentinel di sini; pendengar popstate yang memasangnya sesudah langkah selesai. */if(backTrapAktif&&!navigasiDariBack){batalkanSiagaKeluar();if(viewSebelumBack&&viewSebelumBack!==v)riwayatHalamanBack.push(viewSebelumBack);pasangSentinelBack()}S.adminMenuOpen=false;S.chatDialog=null;S.inboxDialog=null;S.aksiMenu=null;S.memberMove=null;S.memberDelete=null;S.piketTugasMenu=null;S.form=S.detail=S.dutyForm=null;S.financeForm=null;S.financePhoto=null;S.inventarisForm=null;S.inventarisPhoto=null;S.inventarisDetail=null;S.inventarisConfirm=null;S.inventarisPinjam=null;S.idPhoto=null;S.detailOrigin=null;S.detailReturnView=null;if(v==='pesan'){/* Masuk menu Pesan Grup (khusus admin & pengurus; anggota sudah diarahkan ke Home di atas): direktori pengguna dimuat untuk nama/foto pengirim di utas grup. */S.openConversation=null;S.newChat=null;if(S.uid&&typeof loadUserDirectory==='function')loadUserDirectory().then(()=>{if(S.view==='pesan')renderDariData()})}document.body.classList.remove('open');syncAdminTheme();render()}
$('#mn').onclick=()=>document.body.classList.add('open');
$('#mn').replaceChildren(icon('menu',21));
$('#st').replaceChildren(icon('settings',19));
document.querySelector('.logo')?.replaceChildren(icon('check',19));
$('#ov').onclick=()=>{
  document.body.classList.remove('open');
  if(S.adminMenuOpen){S.adminMenuOpen=false;render()}else syncAdminTheme();
};
$('#st').onclick=()=>{
  /* Drawer kanan hanya boleh dibuka ADMIN UTAMA; selain itu klik
     tidak membuka apa pun dan keadaan terbuka apa pun ditutup. */
  if(!S.mainAdmin){S.adminMenuOpen=false;document.body.classList.remove('open');syncAdminTheme();return}
  S.adminMenuOpen=!S.adminMenuOpen;
  document.body.classList.toggle('open',S.adminMenuOpen);
  $('#st').setAttribute('aria-expanded',String(S.adminMenuOpen));
  syncAdminTheme();
  render();
};
/* ===== Halaman terakhir: muat ulang tetap di halaman yang sama =====
   Setiap perpindahan halaman lewat go() disimpan ke sessionStorage —
   pola penjagaan yang sama seperti penyimpanan lain di aplikasi
   (try/catch penuh; lingkungan yang memblokir storage tidak menimbulkan
   error, halaman terakhir cukup tidak diingat). sessionStorage berarti
   ingatan ini hanya berlaku selama tab/sesi peramban terbuka, sama
   seperti pilihan gaya peta. Sesudah muat ulang, halaman terakhir
   dipulihkan SATU KALI oleh render() (views.js) begitu sesi masuk
   terpulihkan & disetujui; alur sebelum masuk tidak berubah. Halaman
   tersimpan yang tidak dikenal atau tidak boleh dibuka pengguna ini
   diabaikan dan aplikasi tetap di Home. */
const LAST_VIEW_KEY='shikoku-family:last-view';
function simpanViewTerakhir(v){try{sessionStorage.setItem(LAST_VIEW_KEY,String(v||''))}catch(e){/* storage terblokir: abaikan */}}
function bacaViewTerakhir(){try{return sessionStorage.getItem(LAST_VIEW_KEY)||''}catch(e){return ''}}
let viewSudahDipulihkan=false;
function pulihkanViewTerakhir(){
  if(viewSudahDipulihkan)return;
  viewSudahDipulihkan=true;
  /* Sentinel tombol Back dipasang di sini: fungsi ini hanya berjalan
     SATU KALI, dari render() sesudah sesi masuk terpulihkan &
     disetujui — titik paling awal aplikasi benar-benar bisa dipakai,
     jadi tombol Back sudah diatur sejak halaman pertama tampil,
     termasuk halaman hasil pemulihan di bawah. */
  pasangSentinelBack();
  const v=bacaViewTerakhir();
  if(!v||v===S.view)return;
  if(typeof V==='undefined'||!V[v])return;
  if(v==='approvals'&&!S.admin)return;
  if(v==='pesan'&&!S.admin)return;
  if((v==='pengaturan'||v==='keamanan')&&!S.mainAdmin)return;
  S.view=v;
  /* Memulihkan halaman Kegiatan sesudah muat ulang: bila halaman
     terakhir adalah DETAIL kegiatan (tersimpan di sessionStorage oleh
     activities.js), pulihkan detail itu beserta arsip bulan/tahun saat
     detail dibuka — bukan bawaan bulan berjalan. Bila kegiatannya
     sudah terhapus, vKegiatan membawanya kembali ke daftar. Tanpa
     detail tersimpan, bawaan arsip bulan berjalan berlaku seperti
     biasa. */
  if(v==='kegiatan'){
    let detailTersimpan=null;
    try{detailTersimpan=JSON.parse(sessionStorage.getItem('shikoku-family:kegiatan-detail')||'null')}catch(e){detailTersimpan=null}
    if(detailTersimpan&&detailTersimpan.id){
      S.activityDetail=String(detailTersimpan.id);
      S._activityDetailAnimate=true;
      if(detailTersimpan.tahun)S.kegiatanTahun=detailTersimpan.tahun;
      if(detailTersimpan.bulan)S.kegiatanBulan=detailTersimpan.bulan;
      if(!detailTersimpan.tahun||!detailTersimpan.bulan)bawaanArsipKegiatan();
    }else bawaanArsipKegiatan();
  }
  /* Halaman Ringkasan & Laporan yang dipulihkan sesudah muat ulang
     diperlakukan sama: bawaan arsipnya bulan berjalan lagi. */
  if(v==='ringkasan')bawaanArsipRingkasan();
}
/* Klik tulisan merek 'SHIKOKU FAMILY' di header -> kembali ke Home;
   go('landing') sekaligus menjadikan Home halaman tersimpan. Kursor
   penunjuknya sudah diatur CSS #brand-title. */
const brandTitleEl=$('#brand-title');
if(brandTitleEl){
  brandTitleEl.setAttribute('title','Kembali ke Home');
  brandTitleEl.addEventListener('click',()=>go('landing'));
}

/* ===== Geser mendatar tabel lebar: seret mouse & Shift + roda =====
   Aturan umum untuk wadah gulir mendatar tabel laporan (.rekap-wrap
   pada tabel rekap absensi, .laporan-wrap pada tabel laporan lain,
   dan .inv-wrap pada tabel Inventari Benda SB):
   1) SERET: menekan tombol kiri mouse lalu menyeret kanan/kiri
      menggeser guliran mendatar wadah mengikuti seretan, seperti
      menggeser kertas. Hanya penunjuk mouse — di layar sentuh usapan
      bawaan peramban sudah menggeser dan tidak diubah.
   2) SHIFT + RODA: menahan Shift sambil menggulir roda di atas wadah
      menggesernya kanan/kiri (roda turun = ke kanan, naik = ke kiri)
      dan menggantikan gulir tegak halaman selama kursor di atasnya.
   Penjagaan klik: seretan yang melewati ambang 5px dianggap seret,
   bukan klik — klik yang mengikuti akhir seretan ditelan satu kali
   (pola yang sama seperti penjaga klik seret-isi absensi), jadi klik
   biasa tanpa seret pada kepala kolom kegiatan (panel hapus admin)
   dan pada pembatas wilayah (lipat/buka) tetap bekerja persis
   seperti sebelumnya. Semua pendengar didelegasikan ke document
   supaya tetap berlaku sesudah halaman digambar ulang. */
(function(){
  const SELEKTOR_WADAH='.rekap-wrap,.laporan-wrap,.inv-wrap';
  const cariWadah=target=>(target&&target.closest)?target.closest(SELEKTOR_WADAH):null;
  const bisaGeser=w=>w.scrollWidth>w.clientWidth+1;
  let suppressClickUntil=0,suppressWrap=null;
  /* Kursor tangan hanya saat wadah memang meluber (bisa digeser);
     diperiksa saat penunjuk melintas supaya selalu mengikuti isi. */
  document.addEventListener('pointerover',e=>{
    const w=cariWadah(e.target);
    if(w)w.classList.toggle('bisa-seret',bisaGeser(w));
  });
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||!e.isPrimary||e.button!==0)return;
    const w=cariWadah(e.target);
    if(!w||!bisaGeser(w))return;
    /* Seretan tidak dimulai dari unsur interaktif di dalam tabel */
    if(e.target.closest('a,button,input,select,textarea,label,[contenteditable="true"]'))return;
    const pointerId=e.pointerId,startX=e.clientX,startScroll=w.scrollLeft;
    let aktif=false;
    const onMove=ev=>{
      if(ev.pointerId!==pointerId)return;
      const dx=ev.clientX-startX;
      if(!aktif){
        if(Math.abs(dx)<=5)return;
        aktif=true;
        w.classList.add('menyeret');
      }
      if(ev.cancelable)ev.preventDefault();
      w.scrollLeft=startScroll-dx;
    };
    const onUp=ev=>{
      if(ev.pointerId!==pointerId)return;
      window.removeEventListener('pointermove',onMove);
      window.removeEventListener('pointerup',onUp);
      window.removeEventListener('pointercancel',onUp);
      if(aktif){
        w.classList.remove('menyeret');
        suppressWrap=w;
        suppressClickUntil=Date.now()+400;
      }
    };
    window.addEventListener('pointermove',onMove,{passive:false});
    window.addEventListener('pointerup',onUp);
    window.addEventListener('pointercancel',onUp);
  });
  /* Telan klik pertama sesudah seretan di dalam wadah yang sama */
  document.addEventListener('click',e=>{
    if(suppressWrap&&Date.now()<suppressClickUntil&&suppressWrap.contains(e.target)){
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      suppressWrap=null;
      suppressClickUntil=0;
    }
  },true);
  document.addEventListener('wheel',e=>{
    if(!e.shiftKey)return;
    const w=cariWadah(e.target);
    if(!w||!bisaGeser(w))return;
    let d=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX;
    if(!d)return;
    if(e.deltaMode===1)d*=16;
    else if(e.deltaMode===2)d*=w.clientWidth;
    e.preventDefault();
    w.scrollLeft+=d;
  },{passive:false});
})();


/* ===== Usap dari TEPI layar = tombol Kembali (semua halaman) =====
   Isyarat: usapan mendatar yang DIMULAI di zona tepi layar (±28px
   dari tepi kiri ATAU kanan), bergerak mendatar ≥70px dengan arah
   dominan mendatar (jarak mendatar > 1,5× jarak tegak), ke arah
   mana pun — sesudah jari/kursor dilepas, aplikasi menjalankan SATU
   langkah "Kembali", persis seperti alur tombol Kembali halaman itu
   sendiri (lihat aksiUsapKembali). Bila ada panel/modal yang sedang
   terbuka, usapan MENUTUP panel itu dulu — setara menekan bidang di
   luarnya — dan halaman tidak berpindah (lihat tutupPanelUsap).
   Mode isyarat (panel vs navigasi) diputuskan saat jari MENYENTUH
   layar lewat pendengar tangkap (capture): panel Kepengurusan dan
   pemilih melayang #qm menutup sendiri dari sentuhan di luar itu
   juga, jadi snapshot harus diambil sebelum penangan mereka
   berjalan — satu usapan tidak pernah menutup panel LALU ikut
   berpindah halaman.
   PENGECUALIAN (usapan tidak memicu apa pun): halaman Peta &
   Wilayah dan panel pin formulir (peta Leaflet menangani
   sentuhannya sendiri); saat ada field isian/teks yang sedang
   difokuskan (pengguna sedang mengetik); saat seret tekan-lama
   sedang berlangsung (baris Kepengurusan, menu drawer, seret gulir
   tabel — dikenali dari kelas penandanya selama isyarat berjalan);
   dan usapan yang mulai dari segmen seret-isi absensi. Zona tepi
   dipilih supaya isyarat ini tidak bertabrakan dengan gulir/seret
   tabel laporan, seret-isi absensi, tekan-lama-seret, dan geser
   peta — semuanya mulai dari tengah bidang, bukan tepi layar.
   Berlaku untuk sentuh di HP dan seret mouse dari tepi di desktop.
   Tidak ada perubahan tampilan apa pun. */
function panelUsapTerbuka(){
  if(S.qrScannerOpen)return true;
  if(document.querySelector('.confirm-overlay,.fin-lightbox,#qm'))return true;
  if(document.body.classList.contains('open'))return true;
  if(S.susunanInline)return true;
  return false;
}
/* Tutup panel teratas dengan cara yang sama seperti menekan bidang
   di luarnya. Mengembalikan true bila ada panel yang ditangani. */
function tutupPanelUsap(){
  /* Pemindai QR layar penuh: tutup lewat penangan resminya — sama
     seperti tombol 'Tutup QR' (kamera berhenti, halaman di belakang
     tetap utuh). */
  if(S.qrScannerOpen&&typeof S.activityScannerStop==='function'){S.activityScannerStop();return true}
  const lapis=document.querySelectorAll('.confirm-overlay,.fin-lightbox,#qm');
  if(lapis.length){
    const el=lapis[lapis.length-1];
    /* Kejadian diarahkan KE elemen latar panel itu sendiri — persis
       ketukan di bidang luar kartunya: penangan latar panel yang
       menutupnya (termasuk penjaga waktu dialog Pesan, yang berlaku
       sama seperti pada ketukan sungguhan). */
    try{el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}))}catch(err){}
    el.click();
    /* Formulir Tanya Admin (#qm versi maskot) tidak punya penangan
       tekan-di-luar: tutup langsung, sama seperti tombol Batalnya. */
    if(el.id==='qm'&&el.isConnected)el.remove();
    return true;
  }
  /* Drawer terbuka: jalankan penangan latarnya (#ov), persis seperti
     menekan bidang di luar drawer. */
  if(document.body.classList.contains('open')){
    const ov=document.getElementById('ov');
    if(ov){ov.click();return true}
    document.body.classList.remove('open');return true;
  }
  /* Panel inline Kepengurusan: sentuhan di luar sungguhan biasanya
     sudah menutupnya saat jari menyentuh layar (penangannya sendiri);
     baris ini cadangan bila keadaannya masih tercatat terbuka. */
  if(S.susunanInline&&typeof tutupInlineSusunan==='function'){tutupInlineSusunan();return true}
  return false;
}
/* Satu langkah Kembali DI DALAM halaman yang sedang tampil: menutup
   sub-tampilan/formulir yang sedang terbuka, persis seperti tombol
   Kembali/Batal milik bagian itu sendiri. Dipakai bersama oleh
   isyarat usap tepi (aksiUsapKembali) dan tombol Back perangkat
   (pendengar popstate di bawah). Mengembalikan true bila ada langkah
   yang dilakukan; false bila halaman sedang polos (tidak ada
   sub-tampilan terbuka) sehingga pemanggil boleh berpindah halaman.
   Panel/modal TIDAK termasuk di sini — itu urusan panelUsapTerbuka/
   tutupPanelUsap, yang dicek pemanggil lebih dulu. */
function langkahKembaliDalamHalaman(){
  /* Panel pin peta di dalam formulir anggota: tutup panelnya saja,
     formulirnya tetap terbuka (sama seperti tombol Batal panel itu
     di members.js). Dari isyarat usap tepi cabang ini tidak terjangkau
     (usap diam saat panel pin terbuka), tetapi tombol Back memang
     harus menutup panel ini lebih dulu. */
  if(S.formPinOpen){S.formPinOpen=false;S.formPinTemp=null;render();return true}
  /* Detail anggota / Kartu ID / Profil: tombol Kembali-nya sendiri —
     kembali ke halaman asal dengan keadaan halaman itu utuh. */
  if(S.detail){if(typeof kembaliDariDetailAnggota==='function'){kembaliDariDetailAnggota();return true}return false}
  /* Formulir tambah/edit anggota: sama seperti tombol Kembali-nya. */
  if(S.form){S.form=null;S.formPinOpen=false;S.formPinTemp=null;S.formPinAlamatHasil='';render();return true}
  if(S.view==='kegiatan'){
    /* Fokus absensi kembali ke detail kegiatan yang sama; detail
       kegiatan kembali ke daftar dengan arsip bulan/tahun yang sama. */
    if(S.absensiEvent||S.absensiRegion){if(typeof leaveAbsensi==='function'){leaveAbsensi();return true}return false}
    if(S.activityDetail){if(typeof leaveActivityDetail==='function'){leaveActivityDetail();return true}return false}
  }
  /* Utas percakapan → daftar percakapan: sama seperti tombol kembali
     utas (isyarat usap di badan utas yang sudah ada tetap konsisten
     — hasil akhirnya sama, keadaan tidak berubah dua kali). */
  if(S.view==='pesan'&&S.openConversation){S.openConversation=null;S.newChat=null;render();return true}
  /* Formulir Laporan Keuangan: sama seperti tombol Batalnya. */
  if(S.view==='keuangan'&&S.financeForm){S.financeForm=null;S.financePhotoState=null;render();return true}
  if(S.view==='inventaris'){
    /* Formulir barang: sama seperti tombol Batalnya; rincian /
       peminjaman yang sedang terbuka ditutup kembali ke daftar. */
    if(S.inventarisForm){S.inventarisForm=null;S.inventarisPhotoState=null;render();return true}
    if(S.inventarisDetail||S.inventarisPinjam){S.inventarisDetail=null;S.inventarisPinjam=null;render();return true}
  }
  /* Formulir Jadwal Piket: sama seperti tombol Batalnya. */
  if(S.view==='piket'&&S.dutyForm){S.dutyForm=null;S.dutyTaskNotice=null;S.dutyTaskConfirm=null;render();return true}
  return false;
}
/* Satu langkah Kembali mengikuti alur halaman yang sedang tampil —
   dipakai isyarat usap tepi dalam mode navigasi. */
function aksiUsapKembali(){
  if(S.view==='peta')return;
  if(S.formPinOpen)return;
  if(langkahKembaliDalamHalaman())return;
  /* Halaman tanpa alur kembali khusus → Home. Di Home diam saja. */
  if(S.view!=='landing')go('landing');
}
/* ===== Tombol Back perangkat/peramban: satu tekanan = satu langkah
   Kembali di dalam aplikasi (lihat blok riwayat di atas go()) =====
   Urutan langkahnya sama seperti isyarat usap tepi: panel/modal yang
   terbuka ditutup dulu, lalu sub-tampilan di dalam halaman, lalu
   halaman sebelumnya dari riwayat navigasi, terakhir Home. Sesudah
   SETIAP langkah yang tertangani, penyangga diisi ulang sampai penuh
   (pasangSentinelBack) — tekanan berikutnya selalu punya entri untuk
   dikonsumsi, berapa pun banyaknya langkah. */
window.addEventListener('popstate',e=>{
  const st=e&&e.state;
  const idxTujuan=(st&&st.shikokuBack&&typeof st.idx==='number')?st.idx:null;
  /* Sinkronkan daftar penyangga dengan posisi tumpukan yang
     sebenarnya sesudah traversal ini, apa pun yang terjadi sesudah
     ini (termasuk gerbang masuk): hitungan entri tidak boleh
     meleset dari kenyataan. */
  if(idxTujuan===null){
    /* Mendarat di entri awal dokumen atau entri asing: semua entri
       penyangga sudah terlewati. */
    tumpukanIdxBack=[];
  }else{
    const pos=tumpukanIdxBack.indexOf(idxTujuan);
    if(pos>=0){
      /* Mendarat di entri penyangga yang dikenal: pangkas daftar
         sampai entri itu (entri di atasnya sudah terkonsumsi). */
      tumpukanIdxBack.length=pos+1;
    }else if(!tumpukanIdxBack.length||idxTujuan>tumpukanIdxBack[tumpukanIdxBack.length-1]){
      /* Tombol Maju peramban mendarat di entri penyangga yang tadi
         terkonsumsi: entri itu ada lagi di posisi sekarang. Bukan
         langkah Back — cukup catat, siaga keluar batal, selesai. */
      tumpukanIdxBack.push(idxTujuan);
      batalkanSiagaKeluar();
      return;
    }else{
      /* Entri penyangga lama yang tidak lagi dikenal (mis. hitungan
         sempat terputus): perlakukan sebagai satu-satunya penyangga
         yang tersisa. */
      tumpukanIdxBack=[idxTujuan];
    }
  }
  /* Popstate hasil loncatan siaga keluar sendiri: bukan tekanan
     Back baru, abaikan (siaga tetap berjalan). */
  if(backAbaikanPopstate){backAbaikanPopstate=false;return}
  /* Penyangga belum pernah dipasang (aplikasi belum bisa dipakai)
     atau sedang di gerbang masuk: bukan untuk diatur di sini,
     biarkan perilaku bawaan peramban berjalan. Daftar penyangga
     sudah disinkronkan di atas; pengisian ulang terjadi lewat go()
     atau sentuhan berikutnya. */
  if(!backTrapAktif)return;
  if(document.body.classList.contains('auth-locked')||S.authLoading||!S.uid)return;
  /* 1) Panel/modal/drawer/pemindai QR terbuka: tutup dulu, halaman
        tidak berpindah. */
  if(panelUsapTerbuka()){batalkanSiagaKeluar();tutupPanelUsap();pasangSentinelBack();return}
  /* 2) Sub-tampilan di dalam halaman: kembali satu langkah di dalam
        halaman yang sama. */
  if(langkahKembaliDalamHalaman()){batalkanSiagaKeluar();pasangSentinelBack();return}
  /* 3) Halaman sebelumnya dalam riwayat navigasi aplikasi; tanpa
        riwayat (mis. halaman ini hasil pemulihan sesudah muat ulang)
        tujuannya Home. go() dijalankan dengan penanda
        navigasiDariBack supaya tidak mencatat riwayat baru;
        penyangga diisi ulang di sini sesudah navigasinya selesai. */
  let tujuan=null;
  while(riwayatHalamanBack.length){const calon=riwayatHalamanBack.pop();if(calon&&calon!==S.view){tujuan=calon;break}}
  if(!tujuan&&S.view!=='landing')tujuan='landing';
  if(tujuan){batalkanSiagaKeluar();navigasiDariBack=true;try{go(tujuan)}finally{navigasiDariBack=false}pasangSentinelBack();return}
  /* 4) Sudah di Home dan tidak ada riwayat: SIAGA KELUAR. */
  if(backKeluarSiaga&&Date.now()<backKeluarSiaga){
    /* Tekanan kedua dalam tenggang yang tetap memicu popstate
       (sisa penyangga belum terloncati): jangan pasang apa pun —
       loncatkan sisa tumpukan ke entri awal supaya tekanan
       berikutnya benar-benar keluar. */
    loncatKeEntriAwalBack();
    return;
  }
  backKeluarSiaga=Date.now()+2500;
  tampilkanPetunjukKeluar();
  /* Tumpukan langsung diloncatkan ke entri awal: tekanan kedua
     dalam tenggang tidak lagi memicu popstate, jadi peramban/TWA
     keluar dengan sendirinya, persis aplikasi Android biasa. */
  loncatKeEntriAwalBack();
  if(backKeluarTimer)clearTimeout(backKeluarTimer);
  backKeluarTimer=setTimeout(()=>{
    backKeluarTimer=null;
    backKeluarSiaga=0;
    sembunyikanPetunjukKeluar();
    /* Tenggang habis dan pengguna masih di dalam aplikasi: pasang
       penyangga lagi supaya tekanan Back berikutnya tidak langsung
       keluar tanpa siaga. */
    if(backTrapAktif&&S.uid&&!document.body.classList.contains('auth-locked'))pasangSentinelBack();
  },2500);
});
/* Penguatan gestur untuk penyangga Back: setiap sentuhan/klik
   sungguhan mengisi ulang penyangga yang kurang. Entri yang dibuat
   di tengah gestur membawa aktivasi pengguna, sehingga tidak bisa
   dilompati oleh intervensi manipulasi riwayat Chrome (lihat blok
   riwayat di atas). Selama siaga keluar di Home TIDAK diisi ulang —
   tekanan kedua harus tetap bisa keluar. */
document.addEventListener('pointerdown',()=>{
  if(backTrapAktif&&!backKeluarSiaga&&tumpukanIdxBack.length<BACK_BUFFER)pasangSentinelBack();
},true);

(function(){
  const TEPI=28,JARAK=70;
  let usap=null;
  /* Penanda seret lain yang sedang berlangsung (tekan-lama baris
     Kepengurusan / menu drawer, seret gulir tabel laporan): selama
     salah satunya aktif, isyarat usap tepi dibatalkan — jari yang
     ditahan dulu sampai seret matang lalu digeser mendatar bukan
     isyarat kembali. */
  const seretLainAktif=()=>!!document.querySelector('.org-row-dragging,.menu-dragging,.rekap-wrap.menyeret,.laporan-wrap.menyeret,.inv-wrap.menyeret,table.lk-menyeret');
  const sedangMengetik=()=>{
    const a=document.activeElement;
    if(!a||a===document.body)return false;
    return a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.tagName==='SELECT'||a.isContentEditable===true;
  };
  /* Fase tangkap (capture): snapshot keadaan panel diambil SEBELUM
     penangan tekan-di-luar milik panel lain (Kepengurusan, #qm)
     sempat menutup panelnya dari sentuhan yang sama. */
  document.addEventListener('pointerdown',e=>{
    if(usap||!e.isPrimary)return;
    if(e.button!=null&&e.button>0)return;
    /* Gerbang masuk / sesi belum siap: tidak berbuat apa-apa. */
    if(document.body.classList.contains('auth-locked')||S.authLoading||!S.uid)return;
    /* Halaman Peta & Wilayah: Leaflet menangani sentuhannya sendiri. */
    if(S.view==='peta')return;
    const t=e.target;
    /* Mulai dari peta mana pun (panel pin formulir), dari field
       isian, atau dari segmen seret-isi absensi → bukan isyarat ini. */
    if(t&&t.closest&&t.closest('.leaflet-container,input,textarea,select,[contenteditable="true"],.absensi-seg'))return;
    if(sedangMengetik())return;
    /* Hanya usapan yang DIMULAI di zona tepi layar yang dilacak. */
    const lebar=window.innerWidth||0;
    if(!(e.clientX<=TEPI||e.clientX>=lebar-TEPI))return;
    if(seretLainAktif())return;
    usap={pid:e.pointerId,x:e.clientX,y:e.clientY,panel:panelUsapTerbuka(),batal:false};
  },true);
  document.addEventListener('pointermove',e=>{
    if(!usap||e.pointerId!==usap.pid)return;
    if(seretLainAktif())usap.batal=true;
  });
  const akhiri=e=>{
    if(!usap||e.pointerId!==usap.pid)return;
    const u=usap;usap=null;
    if(u.batal||e.type==='pointercancel')return;
    if(seretLainAktif())return;
    const dx=e.clientX-u.x,dy=e.clientY-u.y;
    if(Math.abs(dx)<JARAK||Math.abs(dx)<=Math.abs(dy)*1.5)return;
    if(u.panel){tutupPanelUsap();return}
    aksiUsapKembali();
  };
  document.addEventListener('pointerup',akhiri);
  document.addEventListener('pointercancel',akhiri);
})();
