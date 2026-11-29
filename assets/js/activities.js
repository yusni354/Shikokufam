/* Kegiatan: peserta, absensi, pemindai QR */
function guard(){return S.db?null:h('p',{class:'warn'},'Penyimpanan belum tersedia.')}
function eventParticipantCount(event){
  return Array.isArray(event.peserta_anggota)?event.peserta_anggota.length:(event.hadir||[]).length;
}
function eventAttendanceCount(event){
  return Array.isArray(event.hadir_anggota)?event.hadir_anggota.length:(event.hadir||[]).length;
}
function activityMemberIds(event,key){
  return Array.isArray(event[key])?event[key].map(String):[];
}
/* ===== Absensi per wilayah: status kehadiran =====
   Status tersimpan di field 'absensi_status' pada dokumen kegiatan yang
   sama (peta id anggota -> 'hadir'|'izin'|'alpha'|'cuti'). Di halaman
   fokus, admin hanya mencentang TIGA pilihan: Hadir / Izin / Cuti.
   Anggota yang tidak dipilih status apa pun otomatis terhitung ALPHA:
   saat absensi wilayah disimpan, yang kosong ditulis 'alpha' ke peta
   status. Dua field lama tetap dirawat persis seperti sebelumnya supaya
   rekap & grafik tetap terbaca: 'peserta_anggota' = anggota yang sudah
   dicatat statusnya, 'hadir_anggota' = yang berstatus hadir. Data lama
   tanpa 'absensi_status' tetap terbaca: anggota di 'hadir_anggota' =
   Hadir, peserta lama yang tidak tercatat hadir = Alpha. */
const ABSENSI_STATUS=[['hadir','Hadir'],['izin','Izin'],['alpha','Alpha'],['cuti','Cuti']];
/* Pilihan yang bisa dicentang admin di halaman fokus (Alpha tidak ada:
   Alpha adalah keadaan kosong/tidak dipilih) */
const ABSENSI_PILIHAN=[['hadir','Hadir'],['izin','Izin'],['cuti','Cuti']];
function activityStatusMap(event){
  const map={};
  if(event.absensi_status&&typeof event.absensi_status==='object'&&!Array.isArray(event.absensi_status)){
    Object.entries(event.absensi_status).forEach(([id,status])=>{
      if(ABSENSI_STATUS.some(([key])=>key===status))map[String(id)]=status;
    });
  }
  const attendees=new Set(activityMemberIds(event,'hadir_anggota'));
  activityMemberIds(event,'peserta_anggota').forEach(id=>{if(!map[id])map[id]=attendees.has(id)?'hadir':'alpha'});
  attendees.forEach(id=>{if(!map[id])map[id]='hadir'});
  return map;
}
function activityStatusOf(event,memberId){
  return activityStatusMap(event)[String(memberId)]||'';
}
async function updateActivityMember(eventId,memberId,action){
  if(!S.admin)throw new Error('Hanya admin yang dapat mengelola peserta kegiatan.');
  if(!S.db)throw new Error('Penyimpanan belum tersedia.');
  const event=S.events.find(item=>String(item.id)===String(eventId));
  if(!event)throw new Error('Kegiatan tidak ditemukan.');
  const id=String(memberId),participants=new Set(activityMemberIds(event,'peserta_anggota')),attendees=new Set(activityMemberIds(event,'hadir_anggota'));
  const statusMap=activityStatusMap(event);
  if(action==='add')participants.add(id);
  else if(action==='present'){participants.add(id);attendees.add(id);statusMap[id]='hadir'}
  else if(action==='absent'){participants.add(id);attendees.delete(id);statusMap[id]='alpha'}
  else if(action==='remove'){participants.delete(id);attendees.delete(id);delete statusMap[id]}
  else throw new Error('Tindakan peserta tidak dikenal.');
  await S.db.collection('events').doc(eventId).update({peserta_anggota:[...participants],hadir_anggota:[...attendees],absensi_status:statusMap});
}
/* Anggota aktif satu wilayah, urut nama — daftar yang diabsen di tahap 2 */
function absensiRegionMembers(region){
  return S.members
    .filter(member=>String(member.status||'aktif').toLowerCase()!=='nonaktif'&&memberRegion(member)===region)
    .sort((a,b)=>(a.nama||'').localeCompare(b.nama||'','id'));
}
/* ===== Nama manual pada absensi (tamu / belum terdaftar) =====
   Pengelola absensi bisa menambahkan nama yang TIDAK ada di daftar
   anggota lewat opsi 'Tambah Nama' di halaman fokus absensi. Nama itu
   tersimpan di field 'absensi_manual' pada dokumen kegiatan yang sama
   — daftar {id, nama, wilayah} — BUKAN sebagai anggota baru. Status
   kehadirannya memakai peta 'absensi_status' yang sama dengan anggota
   (kunci = id manual), jadi Hadir/Izin/Cuti/Alpha, rekap, dan grafik
   memperlakukannya persis seperti nama lain. Di daftar absensi nama
   manual ditandai label 'Manual' (pola yang sama seperti Jadwal
   Piket). Menambah & menghapus nama manual tersimpan LANGSUNG ke
   dokumen kegiatan (tidak menunggu 'Simpan absensi'); statusnya tetap
   lewat draf + 'Simpan absensi' seperti anggota. */
function absensiManualEntries(event){
  if(!event||!Array.isArray(event.absensi_manual))return [];
  const seen=new Set(),out=[];
  event.absensi_manual.forEach(item=>{
    if(!item||typeof item!=='object')return;
    const id=String(item.id||''),nama=String(item.nama||'').trim();
    if(!id||!nama||seen.has(id))return;
    seen.add(id);
    out.push({id,nama,wilayah:String(item.wilayah||'')});
  });
  return out;
}
function absensiManualRegion(event,region){
  return absensiManualEntries(event).filter(item=>item.wilayah===region);
}
async function addAbsensiManual(eventId,region,nama){
  if(!S.admin)throw new Error('Hanya admin yang dapat menambahkan nama ke absensi.');
  if(!S.db)throw new Error('Penyimpanan belum tersedia.');
  const event=S.events.find(item=>String(item.id)===String(eventId));
  if(!event)throw new Error('Kegiatan tidak ditemukan.');
  const bersih=String(nama||'').trim();
  if(!bersih)throw new Error('Nama belum diisi.');
  const entry={id:'manual-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),nama:bersih,wilayah:region};
  const list=[...absensiManualEntries(event),entry];
  await S.db.collection('events').doc(eventId).update({absensi_manual:list});
  /* Cermin lokal supaya nama baru langsung tampil tanpa menunggu
     snapshot berikutnya (snapshot tetap menyusul dan menimpa dengan
     data yang sama). */
  event.absensi_manual=list;
  return entry;
}
async function removeAbsensiManual(eventId,manualId){
  if(!S.admin)throw new Error('Hanya admin yang dapat menghapus nama manual.');
  if(!S.db)throw new Error('Penyimpanan belum tersedia.');
  const event=S.events.find(item=>String(item.id)===String(eventId));
  if(!event)throw new Error('Kegiatan tidak ditemukan.');
  const id=String(manualId);
  const list=absensiManualEntries(event).filter(item=>item.id!==id);
  /* Status nama itu ikut dibuang; peserta/hadir dibangun ulang dari
     peta status persis seperti jalur simpan absensi biasa. */
  const map=activityStatusMap(event);
  delete map[id];
  const peserta=Object.keys(map);
  const hadir=peserta.filter(key=>map[key]==='hadir');
  await S.db.collection('events').doc(eventId).update({absensi_manual:list,peserta_anggota:peserta,hadir_anggota:hadir,absensi_status:map});
  event.absensi_manual=list;event.peserta_anggota=peserta;event.hadir_anggota=hadir;event.absensi_status=map;
}
function buildAbsensiDraft(event,region){
  const draft={};
  absensiRegionMembers(region).forEach(member=>{
    const status=activityStatusOf(event,member.id);
    if(status)draft[String(member.id)]=status;
  });
  absensiManualRegion(event,region).forEach(entry=>{
    const status=activityStatusOf(event,entry.id);
    if(status)draft[entry.id]=status;
  });
  return draft;
}
/* Simpan absensi SATU wilayah: status wilayah lain pada kegiatan yang
   sama dibiarkan utuh, jadi antarwilayah tidak saling menimpa. */
async function saveRegionAttendance(eventId,region,draft){
  if(!S.admin)throw new Error('Hanya admin yang dapat mengelola absensi kegiatan.');
  if(!S.db)throw new Error('Penyimpanan belum tersedia.');
  const event=S.events.find(item=>String(item.id)===String(eventId));
  if(!event)throw new Error('Kegiatan tidak ditemukan.');
  const map=activityStatusMap(event);
  absensiRegionMembers(region).forEach(member=>{
    const id=String(member.id);
    /* Yang dipilih Hadir/Izin/Cuti tersimpan apa adanya; yang KOSONG
       (tidak dipilih status apa pun) tersimpan sebagai 'alpha' —
       Alpha memang berarti tidak ada pilihan yang dicentang. */
    map[id]=draft&&ABSENSI_PILIHAN.some(([key])=>key===draft[id])?draft[id]:'alpha';
  });
  /* Nama manual wilayah ini ikut disimpan dengan aturan yang sama:
     yang dipilih statusnya tersimpan apa adanya, yang kosong 'alpha'. */
  absensiManualRegion(event,region).forEach(entry=>{
    map[entry.id]=draft&&ABSENSI_PILIHAN.some(([key])=>key===draft[entry.id])?draft[entry.id]:'alpha';
  });
  const peserta=Object.keys(map);
  const hadir=peserta.filter(id=>map[id]==='hadir');
  await S.db.collection('events').doc(eventId).update({peserta_anggota:peserta,hadir_anggota:hadir,absensi_status:map});
}
/* Masuk tahap 2: halaman fokus mengabsen satu wilayah untuk satu kegiatan */
function enterAbsensi(event,region){
  S.absensiEvent=String(event.id);
  S.absensiRegion=region;
  S.absensiDraft=buildAbsensiDraft(event,region);
  render();
  window.scrollTo(0,0);
}
function leaveAbsensi(){
  S.absensiEvent=null;
  S.absensiRegion=null;
  S.absensiDraft=null;
  /* Kembali dari halaman fokus absensi menuju halaman DETAIL kegiatan
     yang sama (S.activityDetail tidak diubah di sini). */
  if(S.activityDetail)S._activityDetailAnimate=true;
  render();
  window.scrollTo(0,0);
}

/* Total empat status satu kegiatan — dihitung dari peta status
   activityStatusMap (termasuk pemetaan data lama), persis seperti yang
   ditampilkan kartu kegiatan. Dipakai kartu kegiatan DAN halaman
   Ringkasan Kegiatan supaya angkanya selalu sama. */
function activityTotals(event){
  const totals={hadir:0,izin:0,cuti:0,alpha:0};
  Object.values(activityStatusMap(event)).forEach(st=>{if(totals[st]!=null)totals[st]++});
  return totals;
}
/* Pil total + GRAFIK batang tumpuk + legenda persen dengan gaya yang
   sama persis seperti di kartu kegiatan: tiap segmen berwarna sesuai
   status dan lebarnya sebanding dengan bagiannya dari totalAnggota;
   anggota yang belum tercatat tampil sebagai sisa batang kosong.
   Mengembalikan {pills, chart, legend}. */
function activityTotalsView(totals,totalAnggota){
  const countPill=(cls,label,n)=>h('b',{class:cls},label+' '+n);
  const pills=h('div',{class:'activity-counts','aria-label':'Total absensi kegiatan'},countPill('c-hadir','Hadir',totals.hadir),countPill('c-izin','Izin',totals.izin),countPill('c-cuti','Cuti',totals.cuti),countPill('c-alpha','Alpha',totals.alpha));
  const chartSeg=(cls,label,n)=>{
    const pct=totalAnggota?n/totalAnggota*100:0;
    return h('span',{class:'activity-chart-seg '+cls,style:'width:'+pct+'%',title:label+' '+n+' dari '+totalAnggota+' anggota ('+Math.round(pct)+'%)'},
      pct>=14?h('small',{},Math.round(pct)+'%'):'');
  };
  const recordedTotal=totals.hadir+totals.izin+totals.cuti+totals.alpha;
  const unrecorded=totalAnggota?Math.max(0,totalAnggota-recordedTotal):0;
  const chart=h('div',{class:'activity-chart',role:'img','aria-label':'Grafik absensi kegiatan dari '+totalAnggota+' anggota'},
    chartSeg('s-hadir','Hadir',totals.hadir),
    chartSeg('s-izin','Izin',totals.izin),
    chartSeg('s-cuti','Cuti',totals.cuti),
    chartSeg('s-alpha','Alpha',totals.alpha),
    unrecorded>0&&h('span',{class:'activity-chart-seg s-sisa',style:'width:'+(unrecorded/totalAnggota*100)+'%',title:'Belum tercatat '+unrecorded+' dari '+totalAnggota+' anggota'})
  );
  const legend=totalAnggota?h('div',{class:'activity-chart-legend'},
    ...[['hadir','Hadir'],['izin','Izin'],['cuti','Cuti'],['alpha','Alpha']].map(([key,label])=>
      h('span',{class:'lg-'+key},h('i',{'aria-hidden':'true'}),label+' '+Math.round(totals[key]/totalAnggota*100)+'%')),
    unrecorded>0&&h('span',{class:'lg-sisa'},h('i',{'aria-hidden':'true'}),'Belum tercatat '+Math.round(unrecorded/totalAnggota*100)+'%')
  ):null;
  return {pills,chart,legend};
}
/* ===== Warna aksen per NAMA kegiatan =====
   Tiap nama kegiatan yang berbeda mendapat warna aksennya sendiri dari
   palet lembut aplikasi (selaras warna wilayah/kelompok). Warna
   ditentukan TETAP dari nama kegiatan (hash nama → indeks palet), jadi
   nama yang sama selalu berwarna sama — rangkaian pengulangan satu
   nama satu warna — konsisten antar bulan dan antar muat ulang. Warna
   hanya aksen kartu (pita atas + nuansa judul); warna status
   Hadir/Izin/Cuti/Alpha pada pil & grafik tidak berubah. */
const PALET_WARNA_KEGIATAN=['#3985c6','#24947e','#e28b36','#8e68b5','#d95763','#d45e9f','#6f9e3b','#2b7a8c','#b5651d','#6073c4','#c04b7a','#4f772d'];
function warnaKegiatan(nama){
  const s=String(nama||'').trim().toLowerCase();
  let hash=5381;
  for(let i=0;i<s.length;i++)hash=((hash<<5)+hash+s.charCodeAt(i))>>>0;
  return PALET_WARNA_KEGIATAN[hash%PALET_WARNA_KEGIATAN.length];
}
/* ===== Daftar bawaan dropdown terkelola Nama Kegiatan & Lokasi =====
   Pilihan bawaan berasal dari nama/lokasi yang sudah pernah dipakai
   pada kegiatan tersimpan; pilihan tambahan tersimpan lewat sistem
   pilihan terkelola (dokumen pilihan_nama_kegiatan /
   pilihan_lokasi_kegiatan di koleksi pengaturan). */
function daftarUnikKegiatan(field){
  const seen=new Map();
  (S.events||[]).forEach(ev=>{
    const v=String(ev[field]||'').trim();
    if(!v)return;
    const k=v.toLowerCase();
    if(!seen.has(k))seen.set(k,v);
  });
  return [...seen.values()].sort((a,b)=>a.localeCompare(b,'id'));
}
const hitungPemakaianKegiatan=field=>value=>(S.events||[]).filter(ev=>String(ev[field]||'').trim().toLowerCase()===String(value||'').trim().toLowerCase()).length;
/* Kosongkan dropdown terkelola sesudah kegiatan berhasil dibuat:
   nilai internalnya hanya berubah lewat handler onchange select-nya. */
function resetManagedSelect(wrap){
  try{
    const sel=wrap&&wrap.querySelector?wrap.querySelector('select'):null;
    if(sel){sel.value='';if(typeof sel.onchange==='function')sel.onchange()}
  }catch(e){/* abaikan: formulir akan digambar ulang oleh data baru */}
}
/* ===== Detail kegiatan SATU HALAMAN PENUH =====
   Mengklik kartu kegiatan TIDAK lagi membuka akordeon di dalam grid:
   kartu membuka halaman detail tersendiri (sub-tampilan halaman
   Kegiatan) berisi isi yang dulu tampil pada kartu yang melebar —
   judul + tanggal/waktu + lokasi, pil & grafik persentase kehadiran,
   pemilih wilayah 'Absensi per wilayah', dan Pemindaian QR (admin).
   Keadaan detail disimpan di S.activityDetail (id kegiatan) dan
   ditulis ke sessionStorage bersama arsip bulan/tahun saat detail
   dibuka, supaya sesudah muat ulang pengguna kembali ke detail yang
   sama (ditangani pulihkanViewTerakhir di shell.js); bila kegiatan
   itu sudah terhapus, vKegiatan membawanya kembali ke daftar. */
const KEGIATAN_DETAIL_KEY='shikoku-family:kegiatan-detail';
function simpanDetailKegiatan(){
  try{
    if(S.activityDetail)sessionStorage.setItem(KEGIATAN_DETAIL_KEY,JSON.stringify({id:String(S.activityDetail),tahun:S.kegiatanTahun,bulan:S.kegiatanBulan}));
    else sessionStorage.removeItem(KEGIATAN_DETAIL_KEY);
  }catch(e){/* storage terblokir: abaikan */}
}
function openActivityDetail(id){
  S.activityDetail=String(id);
  S._activityDetailAnimate=true;
  simpanDetailKegiatan();
  render();
  window.scrollTo(0,0);
}
/* Kembali dari detail ke daftar Kegiatan: arsip bulan/tahun TIDAK
   diatur ulang (bawaan bulan berjalan hanya berlaku saat masuk
   halaman Kegiatan dari menu lewat go()), jadi daftar tampil persis
   seperti sebelum masuk detail. */
function leaveActivityDetail(){
  S.activityDetail=null;
  simpanDetailKegiatan();
  S._kegiatanListAnimate=true;
  render();
  window.scrollTo(0,0);
}
/* Kunci tanggal HARI INI menurut tanggal perangkat (YYYY-MM-DD,
   format yang sama dengan field 'tanggal' kegiatan). Dipakai untuk
   menandai kartu kegiatan hari-H dengan latar menyala. */
function activityTodayKey(){
  const t=new Date();
  return [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-');
}
function activityIsToday(event){
  return !!event&&!!event.tanggal&&String(event.tanggal)===activityTodayKey();
}
/* Kartu kegiatan RINGKAS di grid: hanya nama, tanggal & lokasi, dan
   TOTAL absensi gabungan semua wilayah (Hadir/Izin/Cuti/Alpha dari
   peta status tersimpan, dengan pemetaan data lama yang sama seperti
   di tempat lain), plus tombol gigi pengaturan khusus admin di kaki
   kartu. Mengklik badan kartu membuka halaman detail kegiatan;
   klik pada tombol di dalam kartu tidak ikut membuka detail. */
function activityCard(event){
  const registeredMembers=S.members.filter(member=>String(member.status||'aktif').toLowerCase()!=='nonaktif');
  const date=event.tanggal?new Date(event.tanggal+'T00:00:00'):null;
  const dateLabel=date&&!Number.isNaN(date.getTime())?date.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Tanggal belum ditentukan';
  const warnaAksen=warnaKegiatan(event.judul||'Kegiatan komunitas');
  const totals=activityTotals(event);
  /* Pil total hanya menampilkan JUMLAH tiap status (tanpa teks
     persen). Proporsi tiap status terhadap TOTAL KESELURUHAN ANGGOTA
     aktif (semua wilayah, populasi yang sama dengan daftar absensi)
     ditampilkan sebagai GRAFIK batang tumpuk mendatar di bawah pil:
     tiap segmen berwarna sesuai status dan lebarnya sebanding dengan
     bagiannya dari keseluruhan anggota; anggota yang belum tercatat
     statusnya tampil sebagai sisa batang kosong, jadi batang selalu
     utuh 100%. Bila belum ada anggota sama sekali, batang tampil
     kosong tanpa label. */
  const totalAnggota=registeredMembers.length;
  const totalsView=activityTotalsView(totals,totalAnggota);
  const content=[
    /* Lokasi tampil BERSEBELAHAN dengan tanggal & waktu pada baris
       meta kepala kartu (mis. '29 Nov 2026 · 09:00 · Aula Takamatsu'). */
    h('div',{class:'activity-heading'},h('div',{},h('h2',{},event.judul||'Kegiatan komunitas'),h('p',{class:'activity-meta'},icon('calendar',15),h('span',{},dateLabel+(event.waktu?' · '+event.waktu:'')+(event.lokasi?' · '+event.lokasi:'')))),h('span',{class:'activity-heading-side'},h('span',{class:'activity-chevron','aria-hidden':'true'},'\u203a'))),
    totalsView.pills,
    totalsView.chart,
    totalsView.legend,
    /* Keterangan penyebut grafik: jumlah total anggota aktif yang
       menjadi dasar perhitungan batang & legenda di atas. */
    totalAnggota>0&&h('p',{class:'activity-total-note'},'dari total '+totalAnggota+' anggota')
  ];
  /* Tombol PENGATURAN kecil (ikon roda gigi) khusus admin di ujung
     bawah kartu. Mengetuknya membuka panel pengaturan kegiatan
     (Edit / Hapus) lewat S.kegiatanDialog; ketukannya tidak membuka
     halaman detail (rambatannya dihentikan di sini). Anggota biasa
     tidak melihat tombol ini. */
  if(S.admin)content.push(h('div',{class:'activity-card-foot'},
    h('button',{class:'activity-gear-btn',type:'button','aria-label':'Pengaturan kegiatan '+(event.judul||''),title:'Pengaturan kegiatan',
      onclick:e=>{e.stopPropagation();S.kegiatanDialog={id:event.id,tahap:'atur'};render()}},icon('gear',16))));
  const isToday=activityIsToday(event);
  const card=h('article',{class:'card activity-card'+(isToday?' activity-card-today':''),style:'--activity-color:'+warnaAksen,title:isToday?'Hari ini · Ketuk untuk membuka detail kegiatan':'Ketuk untuk membuka detail kegiatan'},...content);
  card.addEventListener('click',e=>{
    if(e.target.closest('button,input,video,a,select,textarea,label'))return;
    openActivityDetail(event.id);
  });
  return card;
}
/* ===== Halaman detail kegiatan (satu halaman penuh) =====
   Isi yang sama seperti badan kartu terbuka dulu: judul kegiatan,
   tanggal/waktu, lokasi, pil & grafik persentase kehadiran,
   'Absensi per wilayah' dengan pemilih wilayahnya (ketuk wilayah ->
   halaman fokus absensi; 'Kembali' dari sana kembali ke halaman
   detail ini), Pemindaian QR dengan tombol 'Absensi QR' (admin),
   dan tombol gigi pengaturan (admin). Tombol 'Kembali' di bagian
   atas membawa ke daftar Kegiatan dengan arsip yang sama. Transisi
   masuknya tenang: pudar + naik halus (kelas 'enter', diatur CSS),
   hanya pada saat halaman detail dibuka — gambar ulang dari data
   latar tidak mengulang animasinya. */
function vActivityDetail(event){
  const registeredMembers=S.members.filter(member=>String(member.status||'aktif').toLowerCase()!=='nonaktif');
  const date=event.tanggal?new Date(event.tanggal+'T00:00:00'):null;
  const dateLabel=date&&!Number.isNaN(date.getTime())?date.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Tanggal belum ditentukan';
  const legacyCount=Array.isArray(event.hadir_anggota)?0:(event.hadir||[]).length;
  const feedback=S.activityFeedback&&String(S.activityFeedback.eventId)===String(event.id)?S.activityFeedback.message:'';
  const status=h('p',{class:'activity-feedback','aria-live':'polite'},feedback);
  const warnaAksen=warnaKegiatan(event.judul||'Kegiatan komunitas');
  const totals=activityTotals(event);
  const totalAnggota=registeredMembers.length;
  const totalsView=activityTotalsView(totals,totalAnggota);
  /* Tahap 1: pilih wilayah dulu. Daftar anggota BELUM tampil di sini;
     admin mengetuk satu wilayah untuk masuk ke halaman pengabsenannya. */
  const regionPick=(region,color)=>{
    const membersInRegion=registeredMembers.filter(member=>memberRegion(member)===region);
    const recorded=membersInRegion.filter(member=>activityStatusOf(event,member.id)).length;
    const present=membersInRegion.filter(member=>activityStatusOf(event,member.id)==='hadir').length;
    return h('button',{class:'activity-region-pick',style:'--region-color:'+color,onclick:e=>{e.stopPropagation();enterAbsensi(event,region)}},
      h('span',{class:'activity-region-pick-main'},h('b',{},region),h('small',{},membersInRegion.length+' anggota · '+recorded+' sudah dicatat · '+present+' hadir')),
      h('span',{class:'activity-region-pick-arrow'},'›'));
  };
  const regionPicks=wilayahEfektif().map(([region,color])=>regionPick(region,color));
  if(registeredMembers.some(member=>memberRegion(member)==='Belum dipilih'))regionPicks.push(regionPick('Belum dipilih','#718096'));
  const content=[
    h('h2',{},event.judul||'Kegiatan komunitas'),
    h('p',{class:'activity-meta'},icon('calendar',15),h('span',{},dateLabel+(event.waktu?' · '+event.waktu:''))),
    event.lokasi&&h('p',{class:'activity-meta'},icon('pin',15),h('span',{},event.lokasi)),
    totalsView.pills,
    totalsView.chart,
    totalsView.legend,
    totalAnggota>0&&h('p',{class:'activity-total-note'},'dari total '+totalAnggota+' anggota'),
    legacyCount>0&&h('p',{class:'warn'},legacyCount+' catatan absensi lama belum terhubung dengan data anggota.'),
    h('h3',{},'Absensi per wilayah'),
    h('div',{class:'activity-region-pick-grid'},...regionPicks)
  ];
  if(S.admin){
    const scanButton=h('button',{class:'btn s',type:'button'},icon('scan',16),h('span',{},'Absensi QR'));
    /* Inti pencatatan dari kode QR: dipakai pemindai kamera layar
       penuh ('Absensi QR') — satu-satunya jalur pencatatan dari kode
       (kolom ketik ID manual sudah dihapus). Mengembalikan hasil terstruktur
       {ok,kind,message,member} supaya tiap pemanggil bisa menampilkan
       umpan baliknya sendiri (teks status / animasi). Pemeriksaan
       'sudah tercatat' membaca data kegiatan TERBARU dari S.events,
       jadi QR yang sama tidak tercatat dobel dalam satu sesi pindai. */
    const resolveBarcode=async value=>{
      const code=String(value||'').trim().replace(/^\*|\*$/g,'');
      if(!code)return{ok:false,kind:'empty',message:'Barcode kosong.'};
      const matches=registeredMembers.filter(member=>memberQrValue(member).toLowerCase()===code.toLowerCase());
      if(matches.length===0)return{ok:false,kind:'unknown',message:'QR tidak dikenal. Kode tidak cocok dengan anggota terdaftar.'};
      if(matches.length>1)return{ok:false,kind:'multi',message:'Barcode cocok dengan beberapa anggota. Periksa nomor kartu terlebih dahulu.'};
      const member=matches[0];
      const freshEvent=S.events.find(item=>String(item.id)===String(event.id))||event;
      if(activityStatusOf(freshEvent,member.id)==='hadir')return{ok:true,kind:'already',member,message:(member.nama||'Anggota')+' sudah tercatat hadir.'};
      try{
        await updateActivityMember(event.id,member.id,'present');
        return{ok:true,kind:'recorded',member,message:(member.nama||'Anggota')+' berhasil dicatat hadir.'};
      }catch(error){console.error(error);return{ok:false,kind:'error',message:'Gagal mencatat kehadiran: '+(error.message||'periksa koneksi')}}
    };
    /* ===== Pemindai QR LAYAR PENUH ('Absensi QR') =====
       Mengetuk tombol langsung membuka kamera memenuhi layar dengan
       bingkai bidik. Sesudah satu QR terbaca, animasi BERHASIL (centang
       hijau membesar) atau GAGAL (silang merah bergetar) tampil singkat
       di atas kamera TANPA menutupnya — pemindai langsung aktif lagi
       untuk QR berikutnya. Kode yang sama diabaikan selama 4 detik
       supaya tidak tercatat dobel karena terbaca berkali-kali. Kamera
       hanya berhenti lewat tombol 'Tutup QR'. Lapisan pemindai tinggal
       di <body> (di luar #app) dan render() dijaga supaya tidak
       menghentikannya, jadi angka di halaman detail di belakang ikut
       segar dari data terbaru dan halaman detail tetap terbuka
       sesudah kamera ditutup. */
    const openQrScanner=()=>{
      if(S.qrScannerOpen)return;
      const video=h('video',{class:'qr-full-video',autoplay:'',muted:'',playsinline:'true'});
      const scanStatus=h('p',{class:'qr-full-status','aria-live':'polite'},'Menyiapkan kamera…');
      const badge=h('div',{class:'qr-full-result','aria-hidden':'true'});
      const closeButton=h('button',{class:'qr-full-close',type:'button'},icon('close',18),h('span',{},'Tutup QR'));
      const overlay=h('div',{class:'qr-full',role:'dialog','aria-modal':'true','aria-label':'Pemindai QR absensi'},
        video,
        h('div',{class:'qr-full-top'},h('p',{class:'qr-full-title'},'Absensi QR'),h('p',{class:'qr-full-sub'},event.judul||'Kegiatan komunitas')),
        h('div',{class:'qr-full-frame'},
          h('span',{class:'qr-corner tl'}),h('span',{class:'qr-corner tr'}),h('span',{class:'qr-corner bl'}),h('span',{class:'qr-corner br'})),
        badge,
        h('div',{class:'qr-full-bottom'},scanStatus,closeButton)
      );
      document.body.appendChild(overlay);
      document.body.classList.add('qr-full-lock');
      S.qrScannerOpen=true;
      let stream=null,active=true,frame=0,busy=false,lastCode='',lastTime=0,sessionCount=0,badgeTimer=0;
      const closeScanner=()=>{
        if(!active)return;
        active=false;
        if(frame)cancelAnimationFrame(frame);
        if(badgeTimer)clearTimeout(badgeTimer);
        if(stream)stream.getTracks().forEach(track=>track.stop());
        video.srcObject=null;
        overlay.remove();
        document.body.classList.remove('qr-full-lock');
        S.qrScannerOpen=false;
        if(S.activityScannerStop===closeScanner)S.activityScannerStop=null;
        render();
      };
      S.activityScannerStop=closeScanner;
      closeButton.onclick=closeScanner;
      const showResult=(ok,message)=>{
        badge.replaceChildren(icon(ok?'check':'close',64));
        badge.className='qr-full-result show '+(ok?'ok':'fail');
        void badge.offsetWidth;
        badge.classList.add('play');
        scanStatus.textContent=message;
        if(navigator.vibrate)navigator.vibrate(ok?80:[60,40,60]);
        if(badgeTimer)clearTimeout(badgeTimer);
        badgeTimer=setTimeout(()=>{badge.className='qr-full-result'},1200);
      };
      const failOpen=message=>{
        video.style.display='none';
        scanStatus.textContent=message;
      };
      (async()=>{
        if(!window.BarcodeDetector||typeof window.BarcodeDetector.getSupportedFormats!=='function'||!navigator.mediaDevices?.getUserMedia){
          failOpen('Pemindaian QR lewat kamera tidak didukung browser ini. Ketuk Tutup QR untuk kembali.');
          return;
        }
        try{
          const formats=await window.BarcodeDetector.getSupportedFormats();
          if(!active)return;
          if(!formats.includes('qr_code')){
            failOpen('Browser ini belum mendukung pembacaan QR. Ketuk Tutup QR untuk kembali.');
            return;
          }
          const detector=new window.BarcodeDetector({formats:['qr_code']});
          stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
          if(!active){stream.getTracks().forEach(track=>track.stop());return}
          video.srcObject=stream;
          await video.play();
          if(!active)return;
          scanStatus.textContent='Arahkan kamera ke QR pada kartu ID anggota.';
          const detect=async()=>{
            if(!active)return;
            if(!busy){
              try{
                const codes=await detector.detect(video);
                if(codes.length&&codes[0].rawValue){
                  const value=String(codes[0].rawValue).trim();
                  const now=Date.now();
                  if(value&&!(value===lastCode&&now-lastTime<4000)){
                    lastCode=value;lastTime=now;busy=true;
                    const result=await resolveBarcode(value);
                    if(active){
                      if(result.ok&&result.kind==='recorded')sessionCount++;
                      showResult(result.ok,result.message+(result.ok&&result.kind==='recorded'?' · Tercatat sesi ini: '+sessionCount:''));
                      setTimeout(()=>{busy=false},1150);
                    }
                  }
                }
              }catch(error){
                console.error(error);
                busy=true;
                scanStatus.textContent='Gagal membaca QR melalui kamera. Coba dekatkan QR ke bingkai bidik.';
                setTimeout(()=>{busy=false},1500);
              }
            }
            if(active)frame=requestAnimationFrame(detect);
          };
          detect();
        }catch(error){
          console.error(error);
          if(active)failOpen('Kamera tidak dapat dibuka: '+(error.message||'izin kamera ditolak')+'. Periksa izin kamera, lalu ketuk Tutup QR untuk kembali.');
        }
      })();
    };
    scanButton.onclick=()=>openQrScanner();
    content.push(
      h('div',{class:'activity-scanner'},
        h('h3',{},'Pemindaian QR'),
        h('div',{class:'activity-scanner-row'},scanButton),
        status)
    );
  }
  if(S.admin)content.push(h('div',{class:'activity-card-foot'},
    h('button',{class:'activity-gear-btn',type:'button','aria-label':'Pengaturan kegiatan '+(event.judul||''),title:'Pengaturan kegiatan',
      onclick:e=>{e.stopPropagation();S.kegiatanDialog={id:event.id,tahap:'atur'};render()}},icon('gear',16))));
  const animate=S._activityDetailAnimate;
  S._activityDetailAnimate=false;
  const detailIsToday=activityIsToday(event);
  return h('div',{class:'activity-detail'+(animate?' enter':'')},
    h('button',{class:'btn s activity-detail-back',onclick:()=>leaveActivityDetail()},icon('back',16),h('span',{},'Kembali')),
    h('section',{class:'card activity-card activity-detail-card'+(detailIsToday?' activity-card-today':''),style:'--activity-color:'+warnaAksen},...content));
}
/* Tahap 2: halaman fokus mengabsen anggota SATU wilayah untuk satu
   kegiatan. Seluruh anggota wilayah tampil; di kanan tiap baris ada
   checklist status Hadir / Izin / Cuti (satu anggota satu status);
   yang tidak dipilih status apa pun terhitung Alpha. Pilihan bekerja
   pada draf lokal dan baru tersimpan lewat tombol 'Simpan absensi',
   jadi status lama tampil terpilih dan bisa diubah. */
function vAbsensiFokus(event,region){
  if(!S.absensiDraft)S.absensiDraft=buildAbsensiDraft(event,region);
  const draft=S.absensiDraft;
  const members=absensiRegionMembers(region);
  /* Baris daftar absensi = anggota wilayah + nama manual (tamu /
     belum terdaftar) pada kegiatan ini. Keduanya diperlakukan sama
     oleh ringkasan, seret-untuk-mengisi, dan penyimpanan status;
     nama manual dibedakan hanya oleh label 'Manual' dan tombol
     hapusnya. */
  const rows=[...members.map(member=>({id:String(member.id),nama:member.nama||'Tanpa nama',manual:false})),
    ...absensiManualRegion(event,region).map(entry=>({id:entry.id,nama:entry.nama,manual:true}))];
  const color=wilayahEfektif().find(([name])=>name===region)?.[1]||'#718096';
  const date=event.tanggal?new Date(event.tanggal+'T00:00:00'):null;
  const dateLabel=date&&!Number.isNaN(date.getTime())?date.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Tanggal belum ditentukan';
  const summary=h('p',{class:'activity-feedback absensi-summary','aria-live':'polite'},'');
  const updateSummary=()=>{
    const counts={hadir:0,izin:0,cuti:0};
    rows.forEach(row=>{const st=draft[row.id];if(st&&counts[st]!=null)counts[st]++});
    const done=counts.hadir+counts.izin+counts.cuti;
    /* Alpha tidak dicentang: ia adalah sisa nama yang belum/tidak
       dipilih statusnya */
    const alpha=rows.length-done;
    summary.textContent=done+' dari '+rows.length+' nama sudah dicatat · '+counts.hadir+' hadir · '+counts.izin+' izin · '+counts.cuti+' cuti · '+alpha+' alpha';
  };
  const feedback=h('p',{class:'activity-feedback','aria-live':'polite'},'');
  /* ===== Seret-untuk-mengisi (drag fill) pada segmen status =====
     Menekan tombol status lalu menyeret ke atas/bawah mengisi semua
     baris yang dilewati dengan status yang sama, langsung pada DRAF
     (tersimpan hanya lewat 'Simpan absensi', sama seperti ketukan).
     Ketukan biasa tanpa seret tetap berperilaku lama (pilih / ketuk
     status yang sama untuk membatalkan) lewat onclick di bawah;
     klik yang mengikuti akhir sebuah seretan ditelan memakai
     penanda waktu suppressClickUntil supaya baris awal tidak malah
     ter-batalkan. Gulir halaman dari luar segmen status tidak
     terganggu: pencegahan gulir hanya berasal dari segmen itu
     sendiri (touch-action:none di CSS + preventDefault saat aktif). */
  const rowSegs=new Map();
  let suppressClickUntil=0;
  const paintRow=id=>{
    const seg=rowSegs.get(id);
    if(!seg)return;
    seg.querySelectorAll('.absensi-opt').forEach(btn=>{
      const on=draft[id]===btn.getAttribute('data-st');
      btn.classList.toggle('on',on);
      btn.setAttribute('aria-pressed',on?'true':'false');
    });
  };
  const applyDragRange=(fromIdx,toIdx,key)=>{
    const lo=Math.min(fromIdx,toIdx),hi=Math.max(fromIdx,toIdx);
    for(let i=lo;i<=hi;i++){
      const mid=rows[i].id;
      if(draft[mid]!==key){draft[mid]=key;paintRow(mid)}
    }
    feedback.textContent='';
    updateSummary();
  };
  const startDragFill=(e,startId,key)=>{
    if(e.button!=null&&e.button>0)return;
    const startIdx=rows.findIndex(r=>r.id===startId);
    if(startIdx<0)return;
    const pointerId=e.pointerId,startY=e.clientY;
    let active=false;
    const onMove=ev=>{
      if(ev.pointerId!==pointerId)return;
      if(!active){
        if(Math.abs(ev.clientY-startY)<8)return;
        active=true;
      }
      if(ev.cancelable)ev.preventDefault();
      const el=document.elementFromPoint(ev.clientX,ev.clientY);
      const rowEl=el&&el.closest?el.closest('.absensi-row'):null;
      if(!rowEl)return;
      const targetIdx=rows.findIndex(r=>r.id===String(rowEl.getAttribute('data-mid')));
      if(targetIdx<0)return;
      applyDragRange(startIdx,targetIdx,key);
    };
    const onUp=ev=>{
      if(ev.pointerId!==pointerId)return;
      window.removeEventListener('pointermove',onMove);
      window.removeEventListener('pointerup',onUp);
      window.removeEventListener('pointercancel',onUp);
      if(active)suppressClickUntil=Date.now()+400;
    };
    window.addEventListener('pointermove',onMove,{passive:false});
    window.addEventListener('pointerup',onUp);
    window.addEventListener('pointercancel',onUp);
  };
  const rowView=row=>{
    const id=row.id;
    const info=h('div',{class:'absensi-info'},
      h('span',{class:'absensi-name-line'},h('b',{},row.nama),row.manual&&h('span',{class:'absensi-manual-tag'},'Manual')));
    if(!S.admin){
      const st=draft[id]||'';
      const label=st?ABSENSI_STATUS.find(([key])=>key===st)[1]:'Belum dicatat';
      return h('div',{class:'absensi-row','data-mid':id},info,h('span',{class:'absensi-chip'+(st?' st-'+st:'')},label));
    }
    const seg=h('div',{class:'absensi-seg',role:'radiogroup','aria-label':'Status kehadiran '+row.nama},
      ...ABSENSI_PILIHAN.map(([key,label])=>h('button',{type:'button',class:'absensi-opt'+(draft[id]===key?' on':''),'data-st':key,'aria-pressed':draft[id]===key?'true':'false',
        onpointerdown:e=>startDragFill(e,id,key),
        onclick:()=>{
          if(Date.now()<suppressClickUntil)return;
          if(draft[id]===key)delete draft[id];
          else draft[id]=key;
          paintRow(id);
          feedback.textContent='';
          updateSummary();
        }},label)));
    rowSegs.set(id,seg);
    /* Nama manual bisa dihapus pengelola: ketukan pertama pada tombol
       sampah mempersenjatainya ('Hapus?'), ketukan kedua benar-benar
       menghapus nama itu dari absensi kegiatan ini — tersimpan
       langsung, statusnya ikut terbuang. */
    let delBtn=null;
    if(row.manual){
      delBtn=h('button',{type:'button',class:'absensi-del','aria-label':'Hapus nama manual '+row.nama,title:'Hapus nama manual'},icon('trash',15));
      let armed=false,armTimer=null;
      delBtn.onclick=async()=>{
        if(!armed){
          armed=true;delBtn.classList.add('arm');delBtn.textContent='Hapus?';
          armTimer=setTimeout(()=>{armed=false;delBtn.classList.remove('arm');delBtn.textContent='';delBtn.append(icon('trash',15))},3000);
          return;
        }
        clearTimeout(armTimer);
        delBtn.disabled=true;
        try{
          await removeAbsensiManual(event.id,id);
          delete draft[id];
          render();
        }catch(error){console.error(error);feedback.textContent='Gagal menghapus nama: '+(error.message||'periksa koneksi')}
      };
    }
    return h('div',{class:'absensi-row','data-mid':id},info,seg,delBtn);
  };
  /* ===== Opsi 'Tambah Nama' (khusus pengelola absensi) =====
     Ketik nama tamu / yang belum terdaftar -> nama tersimpan langsung
     ke dokumen kegiatan ini sebagai nama manual, lalu tampil sebagai
     baris baru di daftar dan bisa ditandai Hadir/Izin/Cuti lewat draf
     seperti nama lainnya. Nama yang sama persis dengan baris yang
     sudah ada di wilayah ini ditolak supaya tidak dobel. */
  let addBox=null;
  if(S.admin){
    const addInput=h('input',{type:'text',maxlength:'80',placeholder:'Nama tamu / belum terdaftar',autocomplete:'off','aria-label':'Nama tambahan untuk absensi'});
    const addBtn=h('button',{type:'button',class:'btn s'},icon('plus',15),h('span',{},'Tambah Nama'));
    const submitAdd=async()=>{
      const nama=addInput.value.trim();
      if(!nama){feedback.textContent='Isi dulu nama yang mau ditambahkan.';addInput.focus();return}
      if(rows.some(r=>r.nama.toLowerCase()===nama.toLowerCase())){feedback.textContent='Nama "'+nama+'" sudah ada di daftar absensi wilayah ini.';return}
      addBtn.disabled=true;
      try{
        await addAbsensiManual(event.id,region,nama);
        render();
      }catch(error){console.error(error);feedback.textContent='Gagal menambahkan nama: '+(error.message||'periksa koneksi');addBtn.disabled=false}
    };
    addBtn.onclick=submitAdd;
    addInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submitAdd()}});
    addBox=h('div',{class:'absensi-add'},
      h('p',{class:'absensi-add-title'},'Tambah nama di luar daftar anggota'),
      h('div',{class:'absensi-add-row'},addInput,addBtn),
      h('p',{class:'absensi-add-note'},'Untuk tamu atau yang belum terdaftar sebagai anggota. Nama tambahan tersimpan pada absensi kegiatan ini saja dan ditandai "Manual".'));
  }
  updateSummary();
  return h('section',{class:'card absensi-card'},
    h('button',{class:'btn s absensi-back',onclick:()=>leaveAbsensi()},icon('back',16),h('span',{},'Kembali')),
    h('p',{class:'absensi-kicker'},'Absensi kegiatan'),
    h('h2',{},event.judul||'Kegiatan komunitas'),
    h('p',{class:'activity-meta'},icon('calendar',15),h('span',{},dateLabel+(event.waktu?' · '+event.waktu:''))),
    event.lokasi&&h('p',{class:'activity-meta'},icon('pin',15),h('span',{},event.lokasi)),
    h('div',{class:'absensi-region-title'},h('span',{class:'absensi-dot',style:'background:'+color}),h('h3',{},'Wilayah '+region)),
    summary,
    rows.length?h('div',{class:'absensi-list'},...rows.map(rowView)):h('p',{class:'activity-empty'},'Belum ada anggota di wilayah ini.'),
    addBox,
    S.admin&&h('p',{class:'activity-help'},'Ketuk salah satu status di kanan nama anggota. Ketuk status yang sama sekali lagi untuk membatalkan pilihan. Tekan lalu seret satu status ke baris-baris lain untuk mengisi banyak anggota sekaligus dengan status yang sama. Anggota yang tidak dipilih statusnya terhitung Alpha.'),
    S.admin&&h('div',{class:'absensi-savebar'},
      h('button',{class:'btn',onclick:async()=>{
        try{
          await saveRegionAttendance(event.id,region,draft);
          /* Berhasil tersimpan: langsung kembali ke pilihan wilayah
             pada kartu kegiatan yang sama (kartu tetap terbuka).
             Bila gagal, tetap di halaman ini dan pesan kesalahan
             tampil lewat feedback di bawah. */
          leaveAbsensi();
        }catch(error){console.error(error);feedback.textContent='Gagal menyimpan absensi: '+(error.message||'periksa koneksi')}
      }},'Simpan absensi'),
      h('button',{class:'btn s',onclick:()=>leaveAbsensi()},'Kembali')),
    feedback
  );
}
/* ===== Ruangan laporan: halaman Ringkasan & Laporan dibagi empat
   ruangan dengan tab di bagian atas — Kegiatan, Jadwal Piket,
   Keuangan, Anggota. Mengetuk satu tab hanya menampilkan ruangan itu;
   ruangan lain tersembunyi. Ruangan yang terakhir dibuka diingat di
   sessionStorage (pola yang sama seperti halaman terakhir aplikasi),
   dan ruangan bawaan yang terbuka pertama adalah Kegiatan.
   Semua ruangan baca-saja dan dihitung dari data aplikasi yang sudah
   ada: kegiatan (events), keuangan, jadwal piket (cleaning_duties),
   dan anggota (members) — tidak ada model data baru. ===== */
const RINGKASAN_RUANG=[['kegiatan','Kegiatan'],['piket','Jadwal Piket'],['keuangan','Keuangan'],['anggota','Anggota']];
const RINGKASAN_RUANG_KEY='shikoku-family:ringkasan-ruang';
function ringkasanRuangAktif(){
  if(!RINGKASAN_RUANG.some(([key])=>key===S.ringkasanRuang)){
    let saved='';
    try{saved=sessionStorage.getItem(RINGKASAN_RUANG_KEY)||''}catch(e){/* storage terblokir: abaikan */}
    S.ringkasanRuang=RINGKASAN_RUANG.some(([key])=>key===saved)?saved:'kegiatan';
  }
  return S.ringkasanRuang;
}
function setRingkasanRuang(ruang){
  S.ringkasanRuang=ruang;
  try{sessionStorage.setItem(RINGKASAN_RUANG_KEY,ruang)}catch(e){/* storage terblokir: abaikan */}
  render();
  window.scrollTo(0,0);
}
function tahunDariTanggal(tanggal){
  const y=parseInt(String(tanggal||'').slice(0,4),10);
  return Number.isNaN(y)?null:y;
}
/* Tabel laporan bersama ruangan-ruangan baru: kepala slate dan baris
   zebra mengikuti gaya tabel rekap, wadahnya bisa digeser kanan-kiri
   bila tabel lebih lebar dari layar. Kolom memakai kelas 'lap-left'
   (rata kiri) atau 'lap-num' (rata kanan, tebal untuk isi angka). */
function laporanTabel(kolom,baris,lebarMin,idTabel){
  const table=h('table',{class:'laporan-table',...(lebarMin?{style:'min-width:'+lebarMin+'px'}:{})},
    h('thead',{},h('tr',{},...kolom.map(([label,kelas])=>h('th',kelas?{class:kelas}:{},label)))),
    h('tbody',{},...baris));
  /* Lebar kolom yang diatur admin utama (lebar-kolom.js): diterapkan
     untuk semua pengguna, pegangannya hanya terpasang untuk admin
     utama. Tanpa id tabel, tabel tampil dengan lebar bawaan. */
  if(idTabel){lkTerapkan(table,idTabel);lkPasang(table,idTabel)}
  return h('div',{class:'laporan-wrap'},table);
}
/* Batang mendatar sederhana untuk kolom 'Bagian' (persen) */
function laporanBar(persen,warna){
  const pct=Math.max(0,Math.min(100,Number(persen)||0));
  return h('span',{class:'laporan-bar','aria-hidden':'true'},
    h('span',{class:'laporan-bar-fill',style:'width:'+pct+'%'+(warna?';background:'+warna:'')}));
}
/* ===== Ruangan KEUANGAN: ringkasan koleksi 'keuangan' pada tahun
   terpilih — total setahun, pengeluaran per bulan, per kategori
   belanja, dan per pengguna/pembelanja. Format uang memakai
   formatYen dari modul Keuangan; pengelompokan per pengguna memakai
   kunci yang sama seperti ringkasan di halaman Laporan Keuangan
   (uid, cadangan nama pengguna). ===== */
function vRingkasanKeuangan(year){
  const records=(S.keuangan||[]).filter(item=>tahunDariTanggal(item.tanggal)===year)
    .sort((a,b)=>String(a.tanggal||'').localeCompare(String(b.tanggal||''))||(a.at||0)-(b.at||0));
  if(!records.length)return [h('p',{class:'warn'},'Belum ada catatan keuangan pada tahun '+year+'.')];
  const total=records.reduce((sum,item)=>sum+(Number(item.jumlah)||0),0);
  const persen=n=>total?Math.round(n/total*100):0;
  const summary=h('section',{class:'card ringkasan-summary'},
    h('h2',{},'Keuangan tahun '+year),
    h('p',{class:'activity-meta'},icon('wallet',15),h('span',{},records.length+' catatan belanja pada tahun ini')),
    h('div',{class:'activity-counts','aria-label':'Total keuangan tahun '+year},
      h('b',{class:'c-cuti'},'Total '+formatYen(total)),
      h('b',{},'Rata-rata '+formatYen(Math.round(total/records.length))+' per catatan')));
  /* Pengeluaran per bulan (hanya bulan yang memiliki catatan) */
  const perBulan=new Map();
  records.forEach(item=>{
    const key=financeMonthKey(item.tanggal);
    if(!key)return;
    const cur=perBulan.get(key)||{count:0,total:0};
    cur.count++;cur.total+=Number(item.jumlah)||0;
    perBulan.set(key,cur);
  });
  const bulanRows=[...perBulan.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([key,v])=>h('tr',{},
    h('td',{class:'lap-left'},financeMonthLabel(key)),
    h('td',{class:'lap-num'},String(v.count)),
    h('td',{class:'lap-num'},formatYen(v.total)),
    h('td',{class:'lap-num'},persen(v.total)+'%')));
  bulanRows.push(h('tr',{class:'lap-total-row'},
    h('td',{class:'lap-left'},'Total tahun '+year),
    h('td',{class:'lap-num'},String(records.length)),
    h('td',{class:'lap-num'},formatYen(total)),
    h('td',{class:'lap-num'},'100%')));
  const bulanCard=h('section',{class:'card lap-card'},
    h('h3',{class:'lap-h'},'Pengeluaran per bulan'),
    laporanTabel([['Bulan','lap-left'],['Catatan','lap-num'],['Total','lap-num'],['Bagian','lap-num']],bulanRows,0,'rekap_keuangan_bulan'));
  /* Pengelompokan generik: kunci -> {label, count, total}, urut total terbesar */
  const kelompokkan=(keyOf,labelOf)=>{
    const map=new Map();
    records.forEach(item=>{
      const key=keyOf(item);
      const cur=map.get(key)||{label:labelOf(item),count:0,total:0};
      cur.count++;cur.total+=Number(item.jumlah)||0;
      map.set(key,cur);
    });
    return [...map.values()].sort((a,b)=>b.total-a.total||a.label.localeCompare(b.label,'id'));
  };
  const kategoriRows=kelompokkan(
    item=>String(item.nama_pengeluaran||'').trim().toLowerCase()||'belanja',
    item=>item.nama_pengeluaran||'Belanja'
  ).map(v=>h('tr',{},
    h('td',{class:'lap-left'},v.label),
    h('td',{class:'lap-num'},String(v.count)),
    h('td',{class:'lap-num'},formatYen(v.total)),
    h('td',{class:'lap-bar-cell'},laporanBar(persen(v.total)),h('span',{class:'lap-pct'},persen(v.total)+'%'))));
  const kategoriCard=h('section',{class:'card lap-card'},
    h('h3',{class:'lap-h'},'Pengeluaran per kategori'),
    laporanTabel([['Kategori','lap-left'],['Catatan','lap-num'],['Total','lap-num'],['Bagian','lap-left']],kategoriRows,0,'rekap_keuangan_kategori'));
  const penggunaRows=kelompokkan(
    item=>String(item.uid||item.nama_user||'anggota'),
    item=>item.nama_user||'Anggota'
  ).map(v=>h('tr',{},
    h('td',{class:'lap-left'},v.label),
    h('td',{class:'lap-num'},String(v.count)),
    h('td',{class:'lap-num'},formatYen(v.total)),
    h('td',{class:'lap-num'},persen(v.total)+'%')));
  const penggunaCard=h('section',{class:'card lap-card'},
    h('h3',{class:'lap-h'},'Belanja per pengguna'),
    laporanTabel([['Nama','lap-left'],['Catatan','lap-num'],['Total','lap-num'],['Bagian','lap-num']],penggunaRows,0,'rekap_keuangan_pengguna'));
  return [summary,bulanCard,kategoriCard,penggunaCard];
}
/* ===== Ruangan ANGGOTA: potret daftar anggota SAAT INI (tanpa
   pemilih tahun) — total anggota aktif, rincian per wilayah dengan
   warna wilayah dan grafik batang tumpuk mengikuti gaya halaman ini,
   lalu rincian angka lain dari field yang memang terisi pada data
   anggota (kelompok, status visa, bidang pekerjaan, jenis kelamin).
   Rincian yang field-nya kosong pada semua anggota tidak ditampilkan.
   Daftar lengkap anggota tetap di halaman Daftar Anggota; ruangan ini
   hanya ringkasan angka. ===== */
function vRingkasanAnggota(){
  const aktif=S.members.filter(member=>String(member.status||'aktif').toLowerCase()!=='nonaktif');
  const total=aktif.length;
  if(!total)return [h('p',{class:'warn'},'Belum ada anggota aktif.')];
  const persen=n=>Math.round(n/total*100);
  const wilayahRows=wilayahEfektif()
    .map(([name,color])=>({name,color,count:aktif.filter(m=>memberRegion(m)===name).length}))
    .filter(r=>r.count>0);
  const belumDipilih=aktif.filter(m=>memberRegion(m)==='Belum dipilih').length;
  if(belumDipilih)wilayahRows.push({name:'Belum dipilih',color:'#718096',count:belumDipilih});
  const chart=h('div',{class:'activity-chart',role:'img','aria-label':'Grafik anggota per wilayah dari '+total+' anggota'},
    ...wilayahRows.map(r=>h('span',{class:'activity-chart-seg',style:'width:'+(r.count/total*100)+'%;background:'+r.color,title:r.name+' '+r.count+' anggota ('+persen(r.count)+'%)'},
      persen(r.count)>=14?h('small',{},persen(r.count)+'%'):'')));
  const legend=h('div',{class:'activity-chart-legend'},
    ...wilayahRows.map(r=>h('span',{},h('i',{style:'background:'+r.color,'aria-hidden':'true'}),r.name+' '+persen(r.count)+'%')));
  const nonaktif=S.members.length-total;
  const summary=h('section',{class:'card ringkasan-summary'},
    h('h2',{},'Anggota saat ini'),
    h('p',{class:'activity-meta'},icon('users',15),h('span',{},'Potret daftar anggota terbaru, tanpa saringan tahun')),
    h('div',{class:'activity-counts','aria-label':'Total anggota'},
      h('b',{class:'c-hadir'},'Aktif '+total),
      nonaktif>0&&h('b',{class:'c-alpha'},'Nonaktif '+nonaktif)),
    chart,legend);
  const wilayahCard=h('section',{class:'card lap-card'},
    h('h3',{class:'lap-h'},'Anggota per wilayah'),
    laporanTabel([['Wilayah','lap-left'],['Anggota','lap-num'],['Bagian','lap-num']],
      wilayahRows.map(r=>h('tr',{},
        h('td',{class:'lap-left'},h('span',{class:'lap-dot',style:'background:'+r.color,'aria-hidden':'true'}),r.name),
        h('td',{class:'lap-num'},String(r.count)),
        h('td',{class:'lap-num'},persen(r.count)+'%'))),0,'rekap_anggota_wilayah'));
  /* Kartu rincian dari satu field anggota; null bila field itu kosong
     pada semua anggota aktif (tidak ada yang bisa dilaporkan). */
  const rincian=(judul,kolom,ambil,idTabel)=>{
    const map=new Map();
    aktif.forEach(member=>{
      const value=String(ambil(member)||'').trim();
      if(!value)return;
      map.set(value,(map.get(value)||0)+1);
    });
    if(!map.size)return null;
    const rows=[...map.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'id'))
      .map(([label,count])=>h('tr',{},
        h('td',{class:'lap-left'},label),
        h('td',{class:'lap-num'},String(count)),
        h('td',{class:'lap-num'},persen(count)+'%')));
    return h('section',{class:'card lap-card'},
      h('h3',{class:'lap-h'},judul),
      laporanTabel([[kolom,'lap-left'],['Anggota','lap-num'],['Bagian','lap-num']],rows,0,idTabel));
  };
  return [summary,wilayahCard,
    rincian('Anggota per kelompok','Kelompok',m=>m.kelompok,'rekap_anggota_kelompok'),
    rincian('Anggota per status visa','Status visa',m=>m.tinggal,'rekap_anggota_visa'),
    rincian('Anggota per bidang pekerjaan','Bidang pekerjaan',m=>m.bidang,'rekap_anggota_bidang'),
    rincian('Anggota per jenis kelamin','Jenis kelamin',m=>m.kelamin,'rekap_anggota_kelamin')
  ].filter(Boolean);
}
/* ===== Ruangan JADWAL PIKET: ringkasan koleksi 'cleaning_duties'
   yang sama dengan halaman Jadwal Piket — jadwal terdekat yang akan
   datang (tanggal, nama bertugas, tugas) dan hitungan jumlah piket
   per anggota pada tahun terpilih. Bentuk penugasan dibaca persis
   seperti di halaman Jadwal Piket: daftar 'assignments', dengan
   cadangan field lama nama/tugas pada dokumennya. ===== */
function piketAssignments(duty){
  return Array.isArray(duty.assignments)&&duty.assignments.length?duty.assignments:[{nama:duty.nama||'',tugas:duty.tugas||''}];
}
function vRingkasanPiket(year){
  const duties=[...(S.cleaningDuties||[])].sort((a,b)=>(a.tanggal||'').localeCompare(b.tanggal||'')||(a.at||0)-(b.at||0));
  if(!duties.length)return [h('p',{class:'warn'},'Belum ada data jadwal piket.')];
  const today=new Date();
  const todayKey=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
  const yearDuties=duties.filter(d=>tahunDariTanggal(d.tanggal)===year);
  const yearAssignments=yearDuties.reduce((n,d)=>n+piketAssignments(d).length,0);
  const upcoming=duties.filter(d=>d.tanggal&&d.tanggal>=todayKey);
  const summary=h('section',{class:'card ringkasan-summary'},
    h('h2',{},'Jadwal piket tahun '+year),
    h('p',{class:'activity-meta'},icon('brush',15),h('span',{},yearDuties.length+' jadwal · '+yearAssignments+' penugasan pada tahun ini')),
    h('div',{class:'activity-counts','aria-label':'Ringkasan jadwal piket'},
      h('b',{class:'c-hadir'},'Jadwal '+yearDuties.length),
      h('b',{class:'c-cuti'},'Penugasan '+yearAssignments),
      upcoming.length?h('b',{class:'c-izin'},'Terdekat '+financeDateLabel(upcoming[0].tanggal)):h('b',{},'Tidak ada jadwal mendatang')));
  const out=[summary];
  if(upcoming.length){
    const rows=[];
    upcoming.slice(0,10).forEach(duty=>{
      piketAssignments(duty).forEach((assignment,index)=>rows.push(h('tr',{},
        h('td',{class:'lap-left'},index===0?financeDateLabel(duty.tanggal):''),
        h('td',{class:'lap-left'},assignment.nama||'—'),
        h('td',{class:'lap-left'},assignment.tugas||'—'))));
    });
    out.push(h('section',{class:'card lap-card'},
      h('h3',{class:'lap-h'},'Jadwal terdekat'),
      laporanTabel([['Tanggal','lap-left'],['Nama bertugas','lap-left'],['Tugas','lap-left']],rows,520,'rekap_piket')));
  }else{
    out.push(h('p',{class:'warn'},'Tidak ada jadwal piket yang akan datang.'));
  }
  if(yearDuties.length){
    const counts=new Map();
    yearDuties.forEach(duty=>piketAssignments(duty).forEach(assignment=>{
      const nama=String(assignment.nama||'').trim();
      if(!nama)return;
      counts.set(nama,(counts.get(nama)||0)+1);
    }));
    const rows=[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'id'))
      .map(([nama,count])=>h('tr',{},
        h('td',{class:'lap-left'},nama),
        h('td',{class:'lap-num'},String(count)),
        h('td',{class:'lap-num'},(yearAssignments?Math.round(count/yearAssignments*100):0)+'%')));
    if(rows.length)out.push(h('section',{class:'card lap-card'},
      h('h3',{class:'lap-h'},'Jumlah piket per anggota · '+year),
      laporanTabel([['Nama','lap-left'],['Kali piket','lap-num'],['Bagian','lap-num']],rows,0,'rekap_piket_anggota')));
  }else{
    out.push(h('p',{class:'warn'},'Belum ada jadwal piket pada tahun '+year+'.'));
  }
  return out;
}
/* ===== Halaman Ringkasan Kegiatan: rekap SELURUH kegiatan dalam satu
   tahun, baca-saja untuk semua pengguna yang masuk & disetujui. Tahun
   sebuah kegiatan ditentukan dari tanggalnya. Total absensi memakai
   sumber & pemetaan status yang sama persis dengan kartu kegiatan
   (activityTotals + activityTotalsView), jadi angka dan grafiknya
   selalu sama dengan yang tampil di halaman Kegiatan. ===== */
function activityYear(event){
  const y=parseInt(String(event.tanggal||'').slice(0,4),10);
  return Number.isNaN(y)?null:y;
}
function activityMonth(event){
  const m=parseInt(String(event.tanggal||'').slice(5,7),10);
  return Number.isNaN(m)||m<1||m>12?null:m;
}
/* Pengurut resmi daftar kartu kegiatan: dari AWAL bulan ke AKHIR
   bulan — tanggal paling awal dulu (di atas), tanggal paling akhir
   terakhir (di bawah); tanggal yang sama diurutkan menurut jam,
   lalu waktu pembuatan. Satu-satunya pengurut yang boleh dipakai
   daftar kartu halaman Kegiatan, supaya urutannya tidak pernah
   terbalik lagi menjadi terbaru-dulu. */
function urutKegiatanAwalKeAkhir(a,b){
  return (a.tanggal||'').localeCompare(b.tanggal||'')||(a.waktu||'').localeCompare(b.waktu||'')||(a.at||0)-(b.at||0);
}
const NAMA_BULAN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
/* Label melayang nama kegiatan pada kepala kolom tabel rekap: saat
   kursor berada di atas kepala kolom, nama kegiatan selengkapnya
   tampil pada label yang melayang di atas kepala kolom itu. Label
   berposisi fixed dan ditempel ke <body>, jadi lebar kolom dan tata
   letak tabel TIDAK berubah sama sekali dan label tidak terpotong
   wadah gulir tabel. Isinya cukup nama kegiatannya saja (tanpa
   tanggal). Kursor pergi, halaman digulir, atau ukuran jendela
   berubah → label hilang dan kepala kolom kembali singkatan. */
let rekapTipEl=null;
function sembunyiRekapTip(){
  if(rekapTipEl){rekapTipEl.remove();rekapTipEl=null}
}
function tampilRekapTip(th,nama){
  sembunyiRekapTip();
  const tip=h('div',{class:'rekap-tip',role:'tooltip'},nama);
  document.body.appendChild(tip);
  rekapTipEl=tip;
  const r=th.getBoundingClientRect();
  const lebar=tip.offsetWidth,tinggi=tip.offsetHeight;
  let kiri=r.left+r.width/2-lebar/2;
  kiri=Math.max(6,Math.min(kiri,window.innerWidth-lebar-6));
  let atas=r.top-tinggi-6;
  if(atas<6)atas=r.bottom+6;
  tip.style.left=kiri+'px';
  tip.style.top=atas+'px';
}
document.addEventListener('scroll',sembunyiRekapTip,true);
window.addEventListener('resize',sembunyiRekapTip);
/* ===== Kepala tabel rekap yang MENGIKUTI guliran halaman =====
   Saat halaman digulir ke bawah melewati tabel rekap, baris kepala
   tabel (Nama | tanggal + singkatan kegiatan | Hadir | Izin | Cuti |
   Alpha | % Hadir) harus tetap terlihat menempel tepat di bawah
   bilah atas aplikasi sampai baris terbawah tabel, supaya keterangan
   kolom selalu terbaca. Kepala asli tidak bisa memakai
   position:sticky biasa: wadah tabel (.rekap-wrap) adalah wadah
   gulir mendatar, jadi kepala lengket akan menempel pada wadah itu —
   bukan pada jendela — dan ikut hilang saat halaman digulir.
   Karena itu dipakai SALINAN kepala yang melayang (fixed, ditempel
   ke <body>): isinya kloningan thead asli dengan lebar tiap kolom
   disalin persis, posisinya diselaraskan pada setiap guliran —
   tegak mengikuti gulir halaman, mendatar mengikuti gulir wadahnya
   (scrollLeft disamakan, dan kolom Nama pada salinan ikut lengket
   di kiri lewat aturan CSS th:first-child yang sama seperti tabel
   asli). Salinan hanya tampil selama sebagian tabel masih berada di
   bawah bilah atas; tepat saat akhir tabel terlewati ia hilang,
   tidak melayang melewati batas bawah tabelnya. Tabel asli sama
   sekali tidak diubah: gulir mendatar, label melayang nama kegiatan,
   klik kepala kolom untuk admin, dan pembatas wilayah tetap bekerja
   seperti sebelumnya — hover & klik pada salinan diteruskan ke
   penangan kepala aslinya. */
let rekapFloatEl=null,rekapFloatWrap=null,rekapFloatSig='';
function geserTipDiBawahHeader(th){
  /* Label nama kegiatan pada kepala melayang: bila posisi wajarnya
     (di atas sel) tertutup bilah atas aplikasi, tampilkan di bawah
     sel melayang supaya tetap terbaca. */
  if(!rekapTipEl)return;
  const hb=document.querySelector('header');
  const batas=hb?hb.getBoundingClientRect().bottom:0;
  if(parseFloat(rekapTipEl.style.top||'0')<batas)
    rekapTipEl.style.top=(th.getBoundingClientRect().bottom+6)+'px';
}
function bangunKepalaRekapMelayang(wrap,table){
  const thead=table.tHead;
  if(!thead)return false;
  if(!rekapFloatEl){
    rekapFloatEl=h('div',{class:'rekap-float-head','aria-hidden':'true'});
    document.body.appendChild(rekapFloatEl);
  }
  const cloneTable=h('table',{class:'rekap-table'});
  cloneTable.style.width=table.offsetWidth+'px';
  const cloneHead=thead.cloneNode(true);
  /* Pegangan atur lebar kolom tidak ikut disalin ke kepala melayang:
     salinan ini hanya penampil, bukan tempat mengatur lebar. */
  cloneHead.querySelectorAll('.lk-handle').forEach(el=>el.remove());
  const asal=thead.querySelectorAll('th'),salinan=cloneHead.querySelectorAll('th');
  salinan.forEach((th,i)=>{
    const o=asal[i];
    if(!o)return;
    th.style.width=o.offsetWidth+'px';
    th.style.minWidth=o.offsetWidth+'px';
    if(o.onmouseenter)th.onmouseenter=()=>{o.onmouseenter({currentTarget:th});geserTipDiBawahHeader(th)};
    if(o.onmouseleave)th.onmouseleave=()=>sembunyiRekapTip();
    if(o.onclick)th.onclick=()=>o.onclick();
  });
  cloneTable.appendChild(cloneHead);
  rekapFloatEl.replaceChildren(cloneTable);
  rekapFloatWrap=wrap;
  rekapFloatSig=thead.innerHTML+'|'+table.offsetWidth;
  return true;
}
function selaraskanKepalaRekap(){
  const wrap=document.querySelector('.rekap-wrap');
  const header=document.querySelector('header');
  if(!wrap||!header){
    if(rekapFloatEl)rekapFloatEl.style.display='none';
    rekapFloatWrap=null;rekapFloatSig='';
    return;
  }
  const table=wrap.querySelector('table.rekap-table');
  if(!table||!table.tHead){
    if(rekapFloatEl)rekapFloatEl.style.display='none';
    return;
  }
  const sig=table.tHead.innerHTML+'|'+table.offsetWidth;
  if(wrap!==rekapFloatWrap||sig!==rekapFloatSig){
    if(!bangunKepalaRekapMelayang(wrap,table))return;
  }
  /* Tepi bawah bilah atas aplikasi (yang memang lengket di atas):
     kepala melayang menempel tepat di bawahnya, tanpa celah dan
     tanpa tertutup. */
  const atasLengket=header.getBoundingClientRect().bottom;
  const r=wrap.getBoundingClientRect();
  const tinggiKepala=table.tHead.offsetHeight;
  /* Tampil hanya selama kepala asli sudah terlewati ke atas TETAPI
     sisa tabel di bawah bilah atas masih lebih tinggi dari kepala —
     sesudah baris terakhir lewat, kepala ikut terlepas. */
  if(!(r.top<atasLengket&&r.bottom>atasLengket+tinggiKepala)){
    rekapFloatEl.style.display='none';
    return;
  }
  rekapFloatEl.style.display='block';
  rekapFloatEl.style.top=atasLengket+'px';
  rekapFloatEl.style.left=(r.left+wrap.clientLeft)+'px';
  rekapFloatEl.style.width=wrap.clientWidth+'px';
  rekapFloatEl.style.height=tinggiKepala+'px';
  if(rekapFloatEl.scrollLeft!==wrap.scrollLeft)rekapFloatEl.scrollLeft=wrap.scrollLeft;
}
const jadwalSelarasKepalaRekap=()=>requestAnimationFrame(selaraskanKepalaRekap);
document.addEventListener('scroll',jadwalSelarasKepalaRekap,true);
window.addEventListener('scroll',jadwalSelarasKepalaRekap,{passive:true});
window.addEventListener('resize',jadwalSelarasKepalaRekap);
/* Gambar ulang halaman (ganti ruangan/bulan/tahun, lipat wilayah,
   data masuk) tidak selalu memicu gulir: selaraskan juga sesudah
   klik/perubahan dan sesudah isi #app diganti. */
document.addEventListener('click',jadwalSelarasKepalaRekap,true);
document.addEventListener('change',jadwalSelarasKepalaRekap,true);
if(window.MutationObserver){
  const appEl=document.getElementById('app');
  if(appEl)new MutationObserver(jadwalSelarasKepalaRekap).observe(appEl,{childList:true});
}
function vRingkasan(){
  const currentYear=new Date().getFullYear();
  const ruang=ringkasanRuangAktif();
  /* Pilihan tahun: gabungan tahun-tahun yang memiliki kegiatan,
     catatan keuangan, atau jadwal piket, ditambah tahun berjalan
     (bawaan terpilih) supaya tahun yang masih kosong pun bisa dipilih
     dan menampilkan pesan kosongnya. Tahun yang sama berlaku untuk
     ruangan Kegiatan, Jadwal Piket, dan Keuangan. */
  const years=[...new Set([currentYear,
    ...S.events.map(activityYear),
    ...(S.keuangan||[]).map(item=>tahunDariTanggal(item.tanggal)),
    ...(S.cleaningDuties||[]).map(duty=>tahunDariTanggal(duty.tanggal))
  ].filter(y=>y!=null))].sort((a,b)=>b-a);
  const selected=years.includes(S.ringkasanTahun)?S.ringkasanTahun:currentYear;
  /* Kegiatan pada tahun terpilih & bulan-bulan yang memiliki kegiatan
     di tahun itu (hanya dipakai ruangan Kegiatan untuk pemilih Bulan).
     Bawaan saat halaman DIBUKA = bulan & tahun BERJALAN hari ini,
     diatur oleh go()/pemulihan halaman di shell.js
     (bawaanArsipRingkasan) yang menulis S.ringkasanTahun/
     S.ringkasanBulan setiap kali masuk halaman ini; selama pengguna
     masih di halaman, pilihannya diingat di S dan gambar ulang tidak
     mengubahnya. Bulan yang ditawarkan = bulan yang memiliki kegiatan
     pada tahun terpilih, DITAMBAH bulan berjalan bila tahun terpilih
     adalah tahun berjalan — jadi bulan ini selalu bisa ditunjuk &
     dipilih walau belum ada kegiatannya (rekapnya tampil kosong
     dengan pesan sopan). */
  const eventsTahunIni=S.events.filter(event=>activityYear(event)===selected);
  const bulanBerjalan=new Date().getMonth()+1;
  const bulanTersedia=[...new Set([...eventsTahunIni.map(activityMonth).filter(m=>m!=null),...(selected===currentYear?[bulanBerjalan]:[])])].sort((a,b)=>a-b);
  const bulanTerpilih=bulanTersedia.includes(S.ringkasanBulan)?S.ringkasanBulan:(selected===currentYear?bulanBerjalan:(bulanTersedia.length?bulanTersedia[bulanTersedia.length-1]:null));
  if(ruang==='kegiatan'&&bulanTerpilih!=null)S.ringkasanBulan=bulanTerpilih;
  const yearSelect=h('select',{'aria-label':'Pilih tahun',onchange:e=>{S.ringkasanTahun=Number(e.target.value);S.ringkasanBulan=null;render()}},
    ...years.map(y=>h('option',{value:String(y)},String(y))));
  yearSelect.value=String(selected);
  let monthSelect=null;
  if(ruang==='kegiatan'&&bulanTersedia.length){
    monthSelect=h('select',{'aria-label':'Pilih bulan',onchange:e=>{S.ringkasanBulan=Number(e.target.value);render()}},
      ...bulanTersedia.map(m=>h('option',{value:String(m)},NAMA_BULAN[m-1])));
    monthSelect.value=String(bulanTerpilih);
  }
  const tabs=h('nav',{class:'ringkasan-tabs','aria-label':'Ruangan laporan'},
    ...RINGKASAN_RUANG.map(([key,label])=>h('button',{type:'button',class:'ringkasan-tab'+(ruang===key?' on':''),'aria-pressed':ruang===key?'true':'false',onclick:()=>{if(ruang!==key)setRingkasanRuang(key)}},label)));
  const head=[h('h1',{},'Ringkasan & Laporan'),guard(),tabs];
  /* Ruangan Anggota adalah potret saat ini: pemilih tahun tidak tampil di sana.
     Ruangan Kegiatan: pemilih Tahun + pemilih Bulan berdampingan dengan
     gaya yang sama, di dalam satu baris saringan. */
  if(ruang!=='anggota'){
    if(monthSelect){
      head.push(h('div',{class:'ringkasan-filters'},
        h('label',{class:'activity-field ringkasan-year'},'Tahun',yearSelect),
        h('label',{class:'activity-field ringkasan-month'},'Bulan',monthSelect)));
    }else{
      head.push(h('label',{class:'activity-field ringkasan-year'},'Tahun',yearSelect));
    }
  }
  if(ruang==='anggota')return [...head,...vRingkasanAnggota()];
  if(ruang==='keuangan')return [...head,...vRingkasanKeuangan(selected)];
  if(ruang==='piket')return [...head,...vRingkasanPiket(selected)];
  /* Ruangan Kegiatan: tabel rekap SATU BULAN terpilih di atas, lalu
     kartu ringkasan tahunan di bagian bawah. Daftar kartu per kegiatan
     hanya ada di halaman Kegiatan. */
  const events=[...eventsTahunIni]
    .sort((a,b)=>(b.tanggal||'').localeCompare(a.tanggal||'')||(b.at||0)-(a.at||0));
  if(!events.length||bulanTerpilih==null){
    return [...head,h('p',{class:'warn'},'Belum ada kegiatan pada tahun '+selected+'.')];
  }
  const namaBulanTerpilih=NAMA_BULAN[bulanTerpilih-1];
  const totalAnggota=S.members.filter(member=>String(member.status||'aktif').toLowerCase()!=='nonaktif').length;
  const yearTotals={hadir:0,izin:0,cuti:0,alpha:0};
  events.forEach(event=>{const t=activityTotals(event);Object.keys(yearTotals).forEach(k=>{yearTotals[k]+=t[k]})});
  /* Penyebut grafik setahun = total anggota aktif × jumlah kegiatan
     tahun itu (gabungan penyebut grafik tiap kartu kegiatan), sehingga
     sisa 'Belum tercatat' berarti slot anggota×kegiatan yang belum
     tercatat statusnya. */
  const yearView=activityTotalsView(yearTotals,totalAnggota*events.length);
  /* Kartu ringkasan TAHUNAN: isinya tetap setahun penuh (tidak mengikuti
     bulan terpilih) dan diletakkan di BAGIAN BAWAH ruangan ini,
     sesudah tabel rekap dan kartu ringkasan bulanan. */
  const summaryCard=h('section',{class:'card ringkasan-summary ringkasan-summary-bawah'},
    h('h2',{},'Ringkasan tahun '+selected),
    h('p',{class:'activity-meta'},icon('calendar',15),h('span',{},events.length+' kegiatan pada tahun ini')),
    yearView.pills,yearView.chart,yearView.legend);
  /* ===== Laporan rekap per anggota: tabel SATU BULAN terpilih =====
     Satu baris per anggota aktif (urut wilayah mengikuti urutan resmi
     wilayahEfektif, lalu nama), satu kolom per kegiatan pada BULAN
     terpilih saja (urut tanggal menaik seperti buku laporan), sel berisi
     huruf status dari peta status yang sama dengan kartu kegiatan —
     H/I/C/A, atau strip bila anggota belum tercatat pada kegiatan itu
     (berbeda dari Alpha tersimpan). Ujung kanan: total tiap status pada
     bulan terpilih itu saja dan persen kehadiran = Hadir ÷ jumlah
     kegiatan bulan itu × 100. */
  const REKAP_HURUF={hadir:'H',izin:'I',cuti:'C',alpha:'A'};
  /* Singkatan nama kegiatan untuk kepala kolom: inisial huruf pertama
     tiap kata, huruf besar ('Sambung Kebaikan' → 'SK', 'Ngaji 2' →
     'N2'). Nama satu kata yang pendek (≤4 huruf, mis. 'dsf') tampil
     apa adanya supaya tetap terbaca wajar. */
  const singkatanKegiatan=nama=>{
    const kata=String(nama||'').trim().split(/\s+/).filter(Boolean);
    if(!kata.length)return '–';
    if(kata.length===1&&kata[0].length<=4)return kata[0].toUpperCase();
    return kata.map(k=>k.charAt(0).toUpperCase()).join('');
  };
  const rekapEvents=events.filter(event=>activityMonth(event)===bulanTerpilih)
    .sort((a,b)=>(a.tanggal||'').localeCompare(b.tanggal||'')||(a.at||0)-(b.at||0));
  /* Bulan terpilih belum memiliki kegiatan (mis. bulan berjalan yang
     masih kosong): tampilkan pesan sopan untuk bulan itu saja, tanpa
     tabel rekap & kartu bulanan yang serba nol; kartu ringkasan
     tahunan tetap tampil karena ia mengikuti tahun terpilih. */
  if(!rekapEvents.length){
    return [...head,
      h('p',{class:'warn'},'Belum ada kegiatan pada bulan '+namaBulanTerpilih+' '+selected+'. Pilih bulan atau tahun lain yang memiliki kegiatan.'),
      summaryCard,dialogRekapKegiatan()];
  }
  const regionOrder=new Map(wilayahEfektif().map(([name],index)=>[name,index]));
  const rekapMembers=S.members
    .filter(member=>String(member.status||'aktif').toLowerCase()!=='nonaktif')
    .sort((a,b)=>{
      const ra=memberRegion(a),rb=memberRegion(b);
      const oa=regionOrder.has(ra)?regionOrder.get(ra):regionOrder.size;
      const ob=regionOrder.has(rb)?regionOrder.get(rb):regionOrder.size;
      if(oa!==ob)return oa-ob;
      if(ra!==rb)return ra.localeCompare(rb,'id');
      return (a.nama||'').localeCompare(b.nama||'','id');
    });
  const shortDate=event=>{
    const d=event.tanggal?new Date(event.tanggal+'T00:00:00'):null;
    return d&&!Number.isNaN(d.getTime())?d.toLocaleDateString('id-ID',{day:'numeric',month:'short'}):'—';
  };
  const rekapHead=h('thead',{},h('tr',{},
    h('th',{class:'rekap-name-head'},'Nama'),
    /* Kepala kolom kegiatan: tanggal + SINGKATAN nama kegiatan saja
       supaya kolom sempit dan seragam, tidak melebar mengikuti panjang
       nama. Saat kursor berada di atasnya (hover desktop) nama asli
       selengkapnya tampil sebagai LABEL MELAYANG di atas kepala kolom
       (lihat tampilRekapTip) — cukup nama kegiatannya saja; lebar
       kolom tidak berubah dan singkatan di kepala kolom tetap.
       Kursor pergi → label hilang. Khusus admin bisa diklik untuk
       membuka panel pengaturan kegiatan itu (satu-satunya tempat
       hapus kegiatan sekarang); anggota biasa tidak mendapat reaksi
       klik apa pun. */
    ...rekapEvents.map(event=>{
      const namaPenuh=event.judul||'Kegiatan komunitas';
      const singkatan=singkatanKegiatan(namaPenuh);
      const label=h('span',{class:'rekap-ev-label'},singkatan);
      const props={class:'rekap-ev'+(S.admin?' rekap-ev-admin':''),
        onmouseenter:ev=>tampilRekapTip(ev.currentTarget,namaPenuh),
        onmouseleave:sembunyiRekapTip};
      if(S.admin)props.onclick=()=>{sembunyiRekapTip();S.rekapDialog={id:event.id,judul:namaPenuh,tanggal:event.tanggal||'',tahap:'atur'};render()};
      return h('th',props,h('small',{},shortDate(event)),label);
    }),
    h('th',{class:'rekap-sum-start',title:'Total Hadir pada bulan terpilih'},'Hadir'),
    h('th',{title:'Total Izin pada bulan terpilih'},'Izin'),
    h('th',{title:'Total Cuti pada bulan terpilih'},'Cuti'),
    h('th',{title:'Total Alpha pada bulan terpilih'},'Alpha'),
    h('th',{title:'Persen kehadiran pada bulan terpilih'},'% Hadir')));
  /* Kelompok per wilayah: anggota sudah terurut wilayah lalu nama,
     jadi tiap kelompok didahului SATU baris pembatas selebar penuh
     tabel (nama wilayah + jumlah anggota + chevron) yang bisa diklik
     untuk melipat/membuka baris-baris anggotanya; keadaan lipat
     diingat di S.rekapLipatan selama aplikasi dibuka (bawaan: semua
     kelompok terbuka). Sel nama tidak lagi memuat label wilayah —
     latarnya memakai turunan pastel sangat muda dari warna wilayah
     (regionColor yang sama dengan pin peta & kepala kelompok), teks
     tetap hitam; pembatas memakai turunan yang sedikit lebih tegas,
     tetap lembut. */
  if(!(S.rekapLipatan instanceof Set))S.rekapLipatan=new Set();
  const rekapTotalKolom=1+rekapEvents.length+5;
  const warnaLembut=(hex,f)=>{
    const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||''));
    if(!m)return '#eef3f6';
    const n=parseInt(m[1],16),campur=v=>Math.round(v+(255-v)*f);
    return 'rgb('+campur((n>>16)&255)+','+campur((n>>8)&255)+','+campur(n&255)+')';
  };
  const kelompokRekap=[];
  rekapMembers.forEach(member=>{
    const wilayah=memberRegion(member);
    const grup=kelompokRekap[kelompokRekap.length-1];
    if(grup&&grup.wilayah===wilayah)grup.anggota.push(member);
    else kelompokRekap.push({wilayah,anggota:[member]});
  });
  const barisRekap=[];
  kelompokRekap.forEach(grup=>{
    const warna=regionColor(grup.wilayah);
    const terlipat=S.rekapLipatan.has(grup.wilayah);
    const barisAnggota=grup.anggota.map(member=>{
      const totals={hadir:0,izin:0,cuti:0,alpha:0};
      const cells=rekapEvents.map(event=>{
        const st=activityStatusOf(event,member.id);
        if(st&&totals[st]!=null){totals[st]++;return h('td',{class:'rekap-st st-'+st},REKAP_HURUF[st])}
        return h('td',{class:'rekap-none'},'–');
      });
      const pct=rekapEvents.length?Math.round(totals.hadir/rekapEvents.length*100):0;
      return h('tr',{class:terlipat?'rekap-tersembunyi':''},
        h('td',{class:'rekap-name',title:member.nama||'Tanpa nama',style:'background:'+warnaLembut(warna,.85)},h('b',{},member.nama||'Tanpa nama')),
        ...cells,
        h('td',{class:'rekap-num rekap-sum-start'},String(totals.hadir)),
        h('td',{class:'rekap-num'},String(totals.izin)),
        h('td',{class:'rekap-num'},String(totals.cuti)),
        h('td',{class:'rekap-num'},String(totals.alpha)),
        h('td',{class:'rekap-num'},pct+'%'));
    });
    const pembatas=h('tr',{class:'rekap-divider'+(terlipat?' tertutup':''),'aria-expanded':terlipat?'false':'true',title:(terlipat?'Tampilkan':'Sembunyikan')+' anggota '+grup.wilayah},
      h('td',{class:'rekap-divider-cell',colspan:String(rekapTotalKolom),style:'background:'+warnaLembut(warna,.62)},
        h('span',{class:'rekap-divider-label'},icon('chevD',14),h('b',{},grup.wilayah),h('span',{class:'rekap-divider-count'},'· '+grup.anggota.length+' anggota'))));
    pembatas.addEventListener('click',()=>{
      const tutup=!S.rekapLipatan.has(grup.wilayah);
      if(tutup)S.rekapLipatan.add(grup.wilayah);else S.rekapLipatan.delete(grup.wilayah);
      pembatas.classList.toggle('tertutup',tutup);
      pembatas.setAttribute('aria-expanded',tutup?'false':'true');
      pembatas.title=(tutup?'Tampilkan':'Sembunyikan')+' anggota '+grup.wilayah;
      barisAnggota.forEach(b=>b.classList.toggle('rekap-tersembunyi',tutup));
    });
    barisRekap.push(pembatas,...barisAnggota);
  });
  const rekapBody=h('tbody',{},...barisRekap);
  /* Tabel rekap ikut sistem lebar kolom admin utama (lebar-kolom.js):
     lebar efektif disesuaikan dengan jumlah kolom bulan ini, lalu
     diterapkan untuk semua pengguna; pegangan aturnya hanya untuk
     admin utama. */
  const rekapTabelEl=h('table',{class:'rekap-table'},rekapHead,rekapBody);
  lkTerapkan(rekapTabelEl,'rekap_kegiatan',lebarRekapEfektif(rekapTotalKolom));
  lkPasang(rekapTabelEl,'rekap_kegiatan');
  const rekapCard=h('section',{class:'card ringkasan-rekap'},
    h('div',{class:'rekap-head-info'},
      h('h3',{class:'rekap-title'},'Rekap '+namaBulanTerpilih+' '+selected),
      h('p',{class:'rekap-subtitle'},rekapEvents.length+' kegiatan pada bulan ini · Total Hadir, Izin, Cuti, Alpha, dan % Hadir dihitung dari bulan ini saja')),
    rekapMembers.length
      ?h('div',{class:'rekap-wrap'},rekapTabelEl)
      :h('p',{class:'warn'},'Belum ada anggota aktif.'));
  /* Kartu ringkasan BULANAN: bentuknya sama persis dengan kartu
     ringkasan tahunan (judul, baris jumlah kegiatan, pil total empat
     status, grafik batang bertumpuk + legenda persen termasuk 'Belum
     tercatat', keterangan total anggota), tetapi dihitung dari BULAN
     TERPILIH saja — totalnya memakai activityTotals yang sama seperti
     kartu kegiatan & kartu tahunan, dan penyebut grafiknya total
     anggota aktif × jumlah kegiatan pada bulan itu. Mengganti
     bulan/tahun menggambar ulang kartu ini mengikuti pilihannya. */
  const monthTotals={hadir:0,izin:0,cuti:0,alpha:0};
  rekapEvents.forEach(event=>{const t=activityTotals(event);Object.keys(monthTotals).forEach(k=>{monthTotals[k]+=t[k]})});
  const monthView=activityTotalsView(monthTotals,totalAnggota*rekapEvents.length);
  const monthlyCard=h('section',{class:'card ringkasan-summary ringkasan-summary-bulanan'},
    h('h2',{},'Ringkasan '+namaBulanTerpilih+' '+selected),
    h('p',{class:'activity-meta'},icon('calendar',15),h('span',{},rekapEvents.length+' kegiatan pada bulan ini')),
    monthView.pills,monthView.chart,monthView.legend,
    totalAnggota>0&&h('p',{class:'activity-total-note'},'dari total '+totalAnggota+' anggota'));
  /* Susunan akhir: saringan Tahun+Bulan → tabel rekap bulan terpilih →
     kartu ringkasan bulanan → kartu ringkasan tahunan di paling bawah. */
  return [...head,rekapCard,monthlyCard,summaryCard,dialogRekapKegiatan()];
}
/* ===== Panel pengaturan kegiatan dari kepala kolom tabel rekap =====
   Dibuka dengan mengklik kepala kolom sebuah kegiatan di tabel rekap
   (khusus admin). Pola aplikasi: tanpa tombol X — mengetuk bidang di
   luar kotak atau tombol penutup menutupnya. Tahap pertama menampilkan
   nama + tanggal kegiatan dan tombol 'Hapus Kegiatan'; menekannya
   membuka konfirmasi tegas yang menyebut nama kegiatannya. Sesudah
   dikonfirmasi, dokumen kegiatan (beserta data absensi di dalamnya)
   dihapus lewat jalur data aplikasi dan tabel digambar ulang. */
function dialogRekapKegiatan(){
  const d=S.rekapDialog;
  if(!d)return null;
  const tutup=()=>{S.rekapDialog=null;render()};
  const nama=d.judul||'Kegiatan komunitas';
  const tgl=d.tanggal?new Date(d.tanggal+'T00:00:00'):null;
  const tglLabel=tgl&&!Number.isNaN(tgl.getTime())?tgl.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Tanggal belum ditentukan';
  if(d.tahap==='yakin'){
    return h('div',{class:'confirm-overlay',onclick:tutup},
      h('div',{class:'card confirm-card',onclick:ev=>ev.stopPropagation()},
        h('b',{class:'confirm-title'},'Hapus Kegiatan'),
        h('p',{class:'confirm-text'},'Hapus kegiatan "'+nama+'" ('+tglLabel+')? Kegiatan ini beserta seluruh data absensinya akan terhapus dan tidak bisa dibatalkan.'),
        h('div',{class:'fl confirm-actions'},
          h('button',{class:'btn s',onclick:tutup},'Batal'),
          h('button',{class:'btn',onclick:async()=>{
            const id=d.id;S.rekapDialog=null;
            try{
              await S.db.collection('events').doc(id).delete();
              S.events=S.events.filter(e=>String(e.id)!==String(id));
            }catch(error){console.error(error);alert('Gagal menghapus kegiatan: '+(error.message||'periksa koneksi'))}
            render();
          }},'Hapus'))));
  }
  return h('div',{class:'confirm-overlay',onclick:tutup},
    h('div',{class:'card confirm-card',onclick:ev=>ev.stopPropagation()},
      h('b',{class:'confirm-title'},'Pengaturan Kegiatan'),
      h('p',{class:'confirm-text'},h('b',{},nama),h('br',{}),tglLabel),
      h('div',{class:'fl confirm-actions'},
        h('button',{class:'btn s',onclick:tutup},'Tutup'),
        h('button',{class:'btn',onclick:()=>{S.rekapDialog={...d,tahap:'yakin'};render()}},'Hapus Kegiatan'))));
}
/* ===== Panel pengaturan kegiatan dari tombol gigi kartu kegiatan =====
   Dibuka dengan mengetuk tombol roda gigi kecil di ujung bawah kartu
   kegiatan (khusus admin). Pola aplikasi yang sama seperti panel dari
   kepala tabel Ringkasan: tanpa tombol X dan tanpa tombol tutup —
   panel hanya ditutup dengan mengetuk bidang di luar kotak. Tahap
   'atur' berisi tepat dua pilihan: 'Edit' membuka formulir edit
   (field yang sama seperti Buat Kegiatan TANPA Pengulangan: Nama &
   Lokasi dropdown terkelola yang sama, Tanggal, Waktu — semua terisi
   nilai kegiatan saat ini; menyimpan hanya memperbarui dokumen
   kegiatan itu, data absensinya tidak berubah) dan 'Hapus' membuka
   konfirmasi tegas yang menyebut nama kegiatan; sesudah dikonfirmasi
   kegiatan beserta data absensinya terhapus dan daftar kartu
   digambar ulang. */
function dialogKegiatanKartu(){
  const d=S.kegiatanDialog;
  if(!d)return null;
  const event=S.events.find(item=>String(item.id)===String(d.id));
  if(!event){S.kegiatanDialog=null;return null}
  const tutup=()=>{S.kegiatanDialog=null;render()};
  const nama=event.judul||'Kegiatan komunitas';
  const tgl=event.tanggal?new Date(event.tanggal+'T00:00:00'):null;
  const tglLabel=tgl&&!Number.isNaN(tgl.getTime())?tgl.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Tanggal belum ditentukan';
  if(d.tahap==='yakin'){
    return h('div',{class:'confirm-overlay',onclick:tutup},
      h('div',{class:'card confirm-card kegiatan-atur-card',onclick:ev=>ev.stopPropagation()},
        h('b',{class:'confirm-title'},'Hapus Kegiatan'),
        h('p',{class:'confirm-text'},'Hapus kegiatan "'+nama+'" ('+tglLabel+')? Kegiatan ini beserta seluruh data absensinya akan terhapus dan tidak bisa dibatalkan.'),
        h('div',{class:'fl confirm-actions'},
          h('button',{class:'btn s',onclick:tutup},'Batal'),
          h('button',{class:'btn',onclick:async()=>{
            const id=d.id;S.kegiatanDialog=null;
            if(String(S.activityDetail)===String(id)){S.activityDetail=null;simpanDetailKegiatan()}
            try{
              await S.db.collection('events').doc(id).delete();
              S.events=S.events.filter(e=>String(e.id)!==String(id));
            }catch(error){console.error(error);alert('Gagal menghapus kegiatan: '+(error.message||'periksa koneksi'))}
            render();
          }},'Hapus'))));
  }
  if(d.tahap==='edit'){
    const judulSel=managedSelect({key:'nama_kegiatan',bawaan:daftarUnikKegiatan('judul'),value:event.judul||'',placeholder:'Pilih nama kegiatan',countUsage:hitungPemakaianKegiatan('judul')});
    const lokasiSel=managedSelect({key:'lokasi_kegiatan',bawaan:daftarUnikKegiatan('lokasi'),value:event.lokasi||'',placeholder:'Pilih lokasi kegiatan',countUsage:hitungPemakaianKegiatan('lokasi')});
    const tglInput=h('input',{type:'date'});
    tglInput.value=event.tanggal||'';
    const waktuInput=h('input',{type:'time'});
    waktuInput.value=event.waktu||'';
    return h('div',{class:'confirm-overlay',onclick:tutup},
      h('div',{class:'card confirm-card kegiatan-edit-card',onclick:ev=>ev.stopPropagation()},
        h('b',{class:'confirm-title'},'Edit Kegiatan'),
        h('div',{class:'activity-create-grid'},
          h('label',{class:'activity-field'},'Nama kegiatan *',judulSel),
          h('label',{class:'activity-field'},'Lokasi *',lokasiSel)),
        h('div',{class:'activity-create-grid'},
          h('label',{class:'activity-field'},'Tanggal *',tglInput),
          h('label',{class:'activity-field'},'Waktu',waktuInput)),
        h('div',{class:'fl confirm-actions'},
          h('button',{class:'btn s',onclick:tutup},'Batal'),
          h('button',{class:'btn',onclick:async()=>{
            const judul=judulSel.getValue().trim();
            const lokasi=lokasiSel.getValue().trim();
            if(!judul||!lokasi||!tglInput.value){alert('Isi nama kegiatan, lokasi, dan tanggal kegiatan.');return}
            const id=event.id,nilaiBaru={judul,tanggal:tglInput.value,waktu:waktuInput.value,lokasi};
            S.kegiatanDialog=null;
            try{
              await S.db.collection('events').doc(id).update(nilaiBaru);
              const ev=S.events.find(item=>String(item.id)===String(id));
              if(ev)Object.assign(ev,nilaiBaru);
            }catch(error){console.error(error);alert('Gagal menyimpan perubahan kegiatan: '+(error.message||'periksa koneksi'))}
            render();
          }},'Simpan'))));
  }
  return h('div',{class:'confirm-overlay',onclick:tutup},
    h('div',{class:'card confirm-card kegiatan-atur-card',onclick:ev=>ev.stopPropagation()},
      h('b',{class:'confirm-title'},'Pengaturan Kegiatan'),
      h('p',{class:'confirm-text'},h('b',{},nama),h('br',{}),tglLabel),
      h('div',{class:'fl confirm-actions'},
        h('button',{class:'btn',onclick:()=>{S.kegiatanDialog={...d,tahap:'edit'};render()}},'Edit'),
        h('button',{class:'btn',onclick:()=>{S.kegiatanDialog={...d,tahap:'yakin'};render()}},'Hapus'))));
}
/* ===== Pengulangan bulanan pada formulir Buat Kegiatan =====
   Tanggal pada formulir adalah AWAL rangkaian. Untuk pola 'tanggal',
   tanggalnya tetap tiap bulan; bila tanggal itu tidak ada pada suatu
   bulan (mis. 31 di Februari), dipakai hari terakhir bulan tersebut.
   Untuk pola 'minggu', dipakai hari yang sama pada minggu ke-n tiap
   bulan (atau kemunculan terakhir hari itu bila memilih 'Terakhir').
   Rangkaian berisi 12 kejadian: kejadian pertama adalah tanggal yang
   sesuai pola pada/setelah tanggal awal, lalu satu per bulan sesudahnya.
   Hasilnya dokumen events BIASA yang berdiri sendiri-sendiri — tidak
   ada aturan pengulangan yang disimpan. */
function activityDateKey(d){
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function activityMonthShort(d){
  return d.toLocaleDateString('id-ID',{month:'short',year:'numeric'});
}
function activityMonthlyByDay(y,m,day){
  const dim=new Date(y,m+1,0).getDate();
  return new Date(y,m,Math.min(day,dim));
}
function activityMonthlyByWeek(y,m,week,weekday){
  if(week==='last'){
    const last=new Date(y,m+1,0);
    return new Date(y,m,last.getDate()-((last.getDay()-weekday+7)%7));
  }
  const n=parseInt(week,10)||1;
  const first=new Date(y,m,1);
  let day=1+((weekday-first.getDay()+7)%7)+(n-1)*7;
  const dim=new Date(y,m+1,0).getDate();
  if(day>dim)day-=7;
  return new Date(y,m,day);
}
/* Pengulangan mingguan: kejadian pertama adalah tanggal awal itu
   sendiri, lalu tiap 7 hari sesudahnya (hari yang sama) sebanyak 12
   kejadian. Hasilnya juga dokumen events biasa yang berdiri sendiri. */
function activityWeeklyDates(startValue){
  const parts=String(startValue).split('-').map(Number);
  const start=new Date(parts[0],(parts[1]||1)-1,parts[2]||1);
  const dates=[];
  for(let i=0;i<12;i++)dates.push(new Date(start.getFullYear(),start.getMonth(),start.getDate()+i*7));
  return dates;
}
function activityDateShort(d){
  return d.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
}
function activityRecurringDates(startValue,mode,opts){
  const parts=String(startValue).split('-').map(Number);
  const start=new Date(parts[0],(parts[1]||1)-1,parts[2]||1);
  const dates=[];
  let offset=0;
  while(dates.length<12&&offset<48){
    const base=new Date(start.getFullYear(),start.getMonth()+offset,1);
    const y=base.getFullYear(),m=base.getMonth();
    const candidate=mode==='tanggal'
      ?activityMonthlyByDay(y,m,opts.day)
      :activityMonthlyByWeek(y,m,opts.week,opts.weekday);
    if(candidate>=start)dates.push(candidate);
    offset++;
  }
  return dates;
}
function vKegiatan(){
  /* Tahap 2 aktif: tampilkan hanya halaman pengabsenan wilayah terpilih */
  if(S.absensiRegion){
    const focused=S.events.find(item=>String(item.id)===String(S.absensiEvent));
    if(focused)return [h('h1',{},'Absensi Kegiatan'),guard(),vAbsensiFokus(focused,S.absensiRegion)];
    S.absensiEvent=null;S.absensiRegion=null;S.absensiDraft=null;
  }
  /* Halaman detail kegiatan (sub-tampilan Kegiatan): bila
     S.activityDetail terisi, tampilkan SATU HALAMAN PENUH detail
     kegiatan itu. Bila kegiatannya sudah terhapus (tidak ditemukan
     padahal data kegiatan sudah termuat), bersihkan keadaan detail
     dan lanjutkan ke daftar seperti biasa. */
  if(S.activityDetail){
    const detailEvent=S.events.find(item=>String(item.id)===String(S.activityDetail));
    if(detailEvent)return [h('h1',{},'Detail Kegiatan'),guard(),vActivityDetail(detailEvent),dialogKegiatanKartu()];
    if(S.events.length){S.activityDetail=null;simpanDetailKegiatan()}
  }
  /* Nama kegiatan & Lokasi: dropdown TERKELOLA (sistem pilihan.js) —
     pilihan bawaan dari nama/lokasi yang pernah dipakai kegiatan
     tersimpan, dengan '＋ Tambah pilihan baru…' dan '－ Hapus pilihan…'
     di bawah daftar; pilihan yang sedang dipakai data tidak bisa
     dihapus (tampil jumlah pemakainya). */
  const title=managedSelect({key:'nama_kegiatan',bawaan:daftarUnikKegiatan('judul'),value:'',placeholder:'Pilih nama kegiatan',countUsage:hitungPemakaianKegiatan('judul')});
  const date=h('input',{type:'date'});
  const time=h('input',{type:'time'});
  const location=managedSelect({key:'lokasi_kegiatan',bawaan:daftarUnikKegiatan('lokasi'),value:'',placeholder:'Pilih lokasi kegiatan',countUsage:hitungPemakaianKegiatan('lokasi')});
  /* Pengulangan: pilihan utama di kolom KETIGA baris ke-2 grid formulir;
     sub-pemilihnya tampil tepat DI BAWAH field Pengulangan di kolom yang
     sama, tersusun rapat ke bawah ('Sekali saja' / 'Setiap minggu' =
     tidak ada tambahan apa pun di bawahnya). */
  const repeat=h('select',{'aria-label':'Pengulangan kegiatan'},
    h('option',{value:'sekali'},'Sekali saja'),
    h('option',{value:'mingguan'},'Setiap minggu'),
    h('option',{value:'bulanan-tanggal'},'Setiap bulan — tanggal tertentu'),
    h('option',{value:'bulanan-minggu'},'Setiap bulan — minggu tertentu'));
  const repeatDay=h('select',{'aria-label':'Tanggal pengulangan bulanan'},
    ...Array.from({length:31},(_,i)=>h('option',{value:String(i+1)},String(i+1))));
  const repeatWeek=h('select',{'aria-label':'Minggu ke- pengulangan bulanan'},
    h('option',{value:'1'},'1'),
    h('option',{value:'2'},'2'),
    h('option',{value:'3'},'3'),
    h('option',{value:'4'},'4'),
    h('option',{value:'last'},'Terakhir'));
  const repeatWeekday=h('select',{'aria-label':'Hari pengulangan bulanan'},
    h('option',{value:'1'},'Senin'),
    h('option',{value:'2'},'Selasa'),
    h('option',{value:'3'},'Rabu'),
    h('option',{value:'4'},'Kamis'),
    h('option',{value:'5'},'Jumat'),
    h('option',{value:'6'},'Sabtu'),
    h('option',{value:'0'},'Minggu'));
  const repeatDateWrap=h('div',{class:'activity-repeat-sub',style:'display:none'},
    h('label',{class:'activity-field'},'Tanggal',repeatDay));
  const repeatWeekWrap=h('div',{class:'activity-repeat-sub activity-repeat-week',style:'display:none'},
    h('label',{class:'activity-field'},'Minggu ke-',repeatWeek),
    h('label',{class:'activity-field'},'Hari',repeatWeekday));
  const repeatFeedback=h('p',{class:'activity-feedback','aria-live':'polite'},'');
  repeat.onchange=()=>{
    repeatDateWrap.style.display=repeat.value==='bulanan-tanggal'?'':'none';
    repeatWeekWrap.style.display=repeat.value==='bulanan-minggu'?'':'none';
    /* Bawaan tanggal mengikuti tanggal awal yang sudah diisi */
    if(repeat.value==='bulanan-tanggal'&&date.value){
      const d=parseInt(String(date.value).split('-')[2],10);
      if(d>=1&&d<=31)repeatDay.value=String(d);
    }
    repeatFeedback.textContent='';
  };
  const semuaEvents=[...S.events].sort((a,b)=>(b.tanggal||'').localeCompare(a.tanggal||'')||(b.at||0)-(a.at||0));
  /* ===== Struktur Tahun & Bulan untuk daftar kartu: kartu yang tampil
     hanya kegiatan SATU BULAN terpilih. Bawaan saat halaman DIBUKA =
     bulan & tahun BERJALAN hari ini, diatur oleh go()/pemulihan
     halaman di shell.js (bawaanArsipKegiatan) yang menulis
     S.kegiatanTahun/S.kegiatanBulan setiap kali masuk halaman ini;
     selama pengguna masih di halaman, pilihannya diingat di S dan
     gambar ulang tidak mengubahnya. Bulan yang ditawarkan = bulan
     yang memiliki kegiatan pada tahun terpilih, DITAMBAH bulan
     berjalan bila tahun terpilih adalah tahun berjalan — jadi bulan
     ini selalu bisa ditunjuk & dipilih walau belum ada kegiatannya
     (daftar kartu tampil kosong dengan pesan sopan). ===== */
  const tahunBerjalan=new Date().getFullYear();
  const bulanBerjalan=new Date().getMonth()+1;
  const tahunTersedia=[...new Set([tahunBerjalan,...semuaEvents.map(activityYear)].filter(y=>y!=null))].sort((a,b)=>b-a);
  const tahunTerpilih=tahunTersedia.includes(S.kegiatanTahun)?S.kegiatanTahun:(semuaEvents.length?activityYear(semuaEvents[0]):tahunBerjalan);
  if(semuaEvents.length)S.kegiatanTahun=tahunTerpilih;
  const eventsTahun=semuaEvents.filter(ev=>activityYear(ev)===tahunTerpilih);
  const bulanTersedia=[...new Set([...eventsTahun.map(activityMonth).filter(m=>m!=null),...(tahunTerpilih===tahunBerjalan?[bulanBerjalan]:[])])].sort((a,b)=>a-b);
  const bulanTerpilih=bulanTersedia.includes(S.kegiatanBulan)?S.kegiatanBulan:(tahunTerpilih===tahunBerjalan?bulanBerjalan:(bulanTersedia.length?bulanTersedia[bulanTersedia.length-1]:null));
  if(bulanTerpilih!=null)S.kegiatanBulan=bulanTerpilih;
  /* Daftar kartu bulan terpilih diurutkan dari AWAL bulan sampai
     AKHIR bulan memakai urutKegiatanAwalKeAkhir: tanggal paling
     awal dulu (di atas), lalu jam untuk tanggal yang sama, lalu
     waktu pembuatan sebagai penentu terakhir — tanggal akhir bulan
     selalu paling bawah. Urutan ini hanya untuk tampilan daftar
     kartu halaman Kegiatan; semuaEvents di atas tetap dipakai apa
     adanya untuk menentukan tahun/bulan yang tersedia. */
  const events=(bulanTerpilih!=null?eventsTahun.filter(ev=>activityMonth(ev)===bulanTerpilih):[])
    .sort(urutKegiatanAwalKeAkhir);
  let kegiatanFilters=null;
  if(semuaEvents.length){
    const yearSelect=h('select',{'aria-label':'Pilih tahun kegiatan',onchange:e=>{S.kegiatanTahun=Number(e.target.value);S.kegiatanBulan=null;render()}},
      ...tahunTersedia.map(y=>h('option',{value:String(y)},String(y))));
    yearSelect.value=String(tahunTerpilih);
    let monthSelect=null;
    if(bulanTersedia.length){
      monthSelect=h('select',{'aria-label':'Pilih bulan kegiatan',onchange:e=>{S.kegiatanBulan=Number(e.target.value);render()}},
        ...bulanTersedia.map(m=>h('option',{value:String(m)},NAMA_BULAN[m-1])));
      monthSelect.value=String(bulanTerpilih);
    }
    kegiatanFilters=h('div',{class:'ringkasan-filters kegiatan-filters'},
      h('label',{class:'activity-field ringkasan-year'},'Tahun',yearSelect),
      monthSelect&&h('label',{class:'activity-field ringkasan-month'},'Bulan',monthSelect));
  }
  let kegiatanDaftar;
  if(!semuaEvents.length)kegiatanDaftar=h('p',{class:'warn'},'Belum ada kegiatan.');
  else if(!events.length)kegiatanDaftar=h('p',{class:'warn'},bulanTerpilih!=null?'Belum ada kegiatan pada bulan '+NAMA_BULAN[bulanTerpilih-1]+' '+tahunTerpilih+'. Pilih bulan atau tahun lain yang memiliki kegiatan.':'Belum ada kegiatan pada tahun '+tahunTerpilih+'. Pilih tahun lain yang memiliki kegiatan.');
  else kegiatanDaftar=h('div',{class:'kegiatan-bulan-blok'+(S._kegiatanListAnimate?' enter':'')},
    h('p',{class:'kegiatan-bulan-judul'},'Kegiatan '+NAMA_BULAN[bulanTerpilih-1]+' '+tahunTerpilih+' · '+events.length+' kegiatan'),
    h('div',{class:'activity-list'},...events.map(activityCard)));
  S._kegiatanListAnimate=false;
  /* Formulir TEPAT 2 baris: baris 1 dua kolom Nama | Lokasi, baris 2
     TIGA kolom Tanggal | Waktu | Pengulangan. Pemilih tambahan
     pengulangan tinggal di dalam kolom ketiga, tepat di bawah field
     Pengulangan, jadi tidak pernah melebar ke baris tersendiri. */
  const repeatCell=h('div',{class:'activity-repeat-cell'},
    h('label',{class:'activity-field activity-repeat-field'},'Pengulangan',repeat),
    repeatDateWrap,repeatWeekWrap);
  const createForm=S.admin&&h('section',{class:'card activity-create'},h('h2',{},'Buat kegiatan'),
    h('div',{class:'activity-create-grid'},
      h('label',{class:'activity-field'},'Nama kegiatan *',title),
      h('label',{class:'activity-field'},'Lokasi *',location)),
    h('div',{class:'activity-create-grid3'},
      h('label',{class:'activity-field'},'Tanggal *',date),
      h('label',{class:'activity-field'},'Waktu',time),
      repeatCell),
    h('button',{class:'btn',onclick:async()=>{
      const judul=title.getValue().trim();
      const lokasi=location.getValue().trim();
      if(!judul||!lokasi||!date.value){alert('Isi nama kegiatan, lokasi, dan tanggal kegiatan.');return}
      try{
        if(repeat.value==='sekali'){
          await S.db.collection('events').add({judul,tanggal:date.value,waktu:time.value,lokasi,peserta_anggota:[],hadir_anggota:[],at:Date.now()});
        }else if(repeat.value==='mingguan'){
          /* Setiap minggu pada hari yang sama dengan tanggal awal,
             12 minggu berturut-turut mulai dari tanggal awal itu. */
          const dates=activityWeeklyDates(date.value);
          const baseAt=Date.now();
          for(let i=0;i<dates.length;i++){
            await S.db.collection('events').add({judul,tanggal:activityDateKey(dates[i]),waktu:time.value,lokasi,peserta_anggota:[],hadir_anggota:[],at:baseAt+i});
          }
          const pesan=dates.length+' kegiatan dibuat (setiap minggu, '+activityDateShort(dates[0])+' – '+activityDateShort(dates[dates.length-1])+')';
          repeatFeedback.textContent=pesan;
          alert(pesan);
        }else{
          const mode=repeat.value==='bulanan-tanggal'?'tanggal':'minggu';
          const dates=activityRecurringDates(date.value,mode,{
            day:parseInt(repeatDay.value,10)||1,
            week:repeatWeek.value,
            weekday:parseInt(repeatWeekday.value,10)||0
          });
          const baseAt=Date.now();
          for(let i=0;i<dates.length;i++){
            await S.db.collection('events').add({judul,tanggal:activityDateKey(dates[i]),waktu:time.value,lokasi,peserta_anggota:[],hadir_anggota:[],at:baseAt+i});
          }
          const pesan=dates.length+' kegiatan dibuat ('+activityMonthShort(dates[0])+' – '+activityMonthShort(dates[dates.length-1])+')';
          repeatFeedback.textContent=pesan;
          alert(pesan);
        }
        resetManagedSelect(title);resetManagedSelect(location);date.value='';time.value='';
        repeat.value='sekali';
        repeatDateWrap.style.display='none';
        repeatWeekWrap.style.display='none';
      }catch(error){console.error(error);alert('Gagal membuat kegiatan: '+(error.message||'periksa koneksi'))}
    }},'Buat kegiatan'),
    repeatFeedback);
  return [
    h('h1',{},'Kegiatan'),
    guard(),
    createForm,
    kegiatanFilters,
    kegiatanDaftar,
    dialogKegiatanKartu()
  ];
}
