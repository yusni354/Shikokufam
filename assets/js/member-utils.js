/* Pembantu data anggota: wilayah, tautan WhatsApp/sosial, nilai kontak */
function regionColor(value){return wilayahEfektif().find(([name])=>name===value)?.[1]||'#718096'}
function memberRegion(member){
  const known=value=>wilayahEfektif().find(([name])=>name.toLowerCase()===String(value||'').trim().toLowerCase())?.[0];
  const legacy=legacyRegionTarget(member);
  if(legacy)return legacy;
  return known(member.wilayah)||inferJapanLocation(member.alamat_jp,member.kota,member.kec_jp,member.kodepos,member.pref,member.wilayah)?.wilayah||'Belum dipilih';
}
/* ===== Alumni anggota =====
   Anggota menjadi alumni lewat tombol Pindah di Kartu ID-nya
   (khusus Pengurus & Admin Utama). Keadaan alumni disimpan pada
   dokumen anggota yang sama di koleksi 'members':
   - alumni: true
   - alumniKeterangan: 'Pulang' | 'Pindah kelompok' (dipilih
     pengelola saat memindahkan)
   - alumniKelompokTujuan: nama kelompok tujuan, HANYA terisi bila
     keterangannya 'Pindah kelompok' (dipilih dari nama kelompok
     yang sudah pernah dipakai alumni lain atau diketik baru oleh
     pengelola saat memindahkan); untuk 'Pulang' selalu kosong
   - alumniWilayahAsal: wilayah anggota saat dipindahkan (potret,
     supaya keterangan wilayah asal tidak berubah bila datanya
     kelak diedit)
   - alumniTanggal (YYYY-MM-DD) & alumniAt (cap waktu) saat
     dipindahkan.
   Alumni TIDAK tampil lagi di daftar anggota aktif; mereka tampil
   di halaman Alumni. */
function isAlumni(member){
  return !!member&&(member.alumni===true||String(member.status_keanggotaan||'').trim().toLowerCase()==='alumni');
}
function anggotaAktifList(){return (S.members||[]).filter(member=>!isAlumni(member))}
function alumniList(){return (S.members||[]).filter(member=>isAlumni(member))}
function alumniKeterangan(member){
  const raw=String(member&&member.alumniKeterangan||'').trim().toLowerCase();
  if(raw.includes('pindah'))return 'Pindah kelompok';
  if(raw.includes('pulang'))return 'Pulang';
  return String(member&&member.alumniKeterangan||'').trim();
}
function alumniKelompokTujuan(member){
  return String(member&&member.alumniKelompokTujuan||'').trim();
}
/* Label keterangan alumni lengkap untuk tampilan: keterangan
   'Pindah kelompok' yang punya kelompok tujuan tampil sebagai
   'Pindah kelompok — <nama kelompok>'; keterangan lain tampil
   apa adanya. */
function alumniKeteranganLabel(member){
  const ket=alumniKeterangan(member);
  const tujuan=alumniKelompokTujuan(member);
  return ket==='Pindah kelompok'&&tujuan?ket+' — '+tujuan:ket;
}
/* Daftar nama kelompok tujuan yang sudah pernah dipakai alumni
   lain: unik (tidak peka huruf besar/kecil, ejaan pertama yang
   menang), urut abjad. Inilah sumber saran combobox kelompok
   tujuan pada panel Pindah ke Alumni — nama baru yang diketik
   pengelola ikut masuk daftar ini begitu tersimpan pada data
   alumni anggota yang dipindahkan, tanpa daftar terkelola
   terpisah. */
function alumniKelompokTujuanList(){
  const seen=new Map();
  alumniList().forEach(member=>{
    const nama=alumniKelompokTujuan(member);
    if(!nama)return;
    const k=nama.toLowerCase();
    if(!seen.has(k))seen.set(k,nama);
  });
  return [...seen.values()].sort((a,b)=>a.localeCompare(b,'id'));
}
function alumniWilayahAsal(member){
  const asal=String(member&&member.alumniWilayahAsal||'').trim();
  if(asal)return asal;
  const area=member?memberRegion(member):'';
  return area&&area!=='Belum dipilih'?area:'Tanpa Wilayah';
}
/* Wilayah lama yang sudah dihapus: Okayama -> Marugame;
   Kagawa -> wilayah terdekat dari alamat (fallback Takamatsu) */
function legacyRegionTarget(member){
  const current=String(member?.wilayah||'').trim().toLowerCase();
  if(current==='okayama')return 'Marugame';
  if(current==='kagawa'){
    const inferred=inferJapanLocation(member.alamat_jp,member.kota,member.kec_jp,member.kodepos,member.pref)?.wilayah;
    return ['Marugame','Takamatsu','Zentsuji / Takuma'].includes(inferred)?inferred:'Takamatsu';
  }
  return null;
}
/* Samakan wilayah tersimpan anggota lama saat data dimuat, lalu simpan seperti biasa */
const regionMigrationPending=new Set();
function migrateMemberRegions(){
  if(!S.db||!Array.isArray(S.members))return;
  S.members.forEach(member=>{
    /* Dijaga per anggota: satu data lama yang bentuknya tidak biasa tidak
       boleh melempar error yang menghentikan pemrosesan anggota lain
       atau gambar ulang daftar. */
    try{
      const target=legacyRegionTarget(member);
      if(!target||!member.id||regionMigrationPending.has(member.id))return;
      regionMigrationPending.add(member.id);
      const stored=target.toUpperCase();
      member.wilayah=stored;
      setTimeout(()=>{
        Promise.resolve()
          .then(()=>S.db.collection('members').doc(member.id).update({wilayah:stored}))
          .catch(error=>console.error('Migrasi wilayah anggota gagal:',error))
          .finally(()=>regionMigrationPending.delete(member.id));
      },0);
    }catch(error){console.error('Migrasi wilayah satu anggota dilewati:',error)}
  });
}
function wilayah(){const m={};S.members.forEach(x=>{const w=memberRegion(x);(m[w]=m[w]||[]).push(x)});return m}
/* ===== Asal halaman detail/kartu anggota (tombol 'Kembali') =====
   Setiap kali detail anggota DIBUKA, halaman yang sedang tampil tepat
   sebelumnya dicatat di S.detailReturnView (dicerminkan juga ke
   S.detailOrigin lama). Tombol 'Kembali' pada detail memakai catatan
   itu untuk mengembalikan pengguna ke halaman tersebut — Home,
   Kegiatan, Ringkasan, Peta, Kepengurusan, daftar anggota, halaman
   mana pun — BUKAN selalu ke daftar anggota. Pemulihan dilakukan
   dengan mengganti S.view secara langsung (bukan lewat go()), jadi
   keadaan halaman asal TIDAK diatur ulang: arsip bulan/tahun
   Kegiatan, halaman detail kegiatan / fokus absensi yang sedang
   terbuka, saringan & pilihan pin Peta, ruangan & arsip Ringkasan,
   serta kata cari / saringan wilayah daftar anggota semua tetap
   seperti saat ditinggalkan, persis pola pemulihan tampilan yang
   sudah dipakai aplikasi. Bila detail dibuka dari detail anggota
   lain, catatan asal TIDAK ditimpa — yang berlaku tetap halaman
   terakhir di luar detail anggota. Bila tidak ada catatan asal sama
   sekali (mis. detail terpasang langsung tanpa lewat openMember,
   seperti keadaan sesudah muat ulang), cadangannya daftar anggota. */
function viewDetailDikenal(v){return !!v&&typeof V!=='undefined'&&!!V[v]}
function openMember(member,origin){
  if(!member)return;
  if(!S.detail){
    /* Halaman yang sedang tampil saat ini adalah asal yang dicatat;
       argumen origin dari pemanggil hanya cadangan bila view saat
       ini tidak dikenal. */
    const asal=viewDetailDikenal(S.view)?S.view:(viewDetailDikenal(origin)?origin:'members');
    S.detailOrigin=asal;
    S.detailReturnView=asal;
  }
  S.detail=member;
  S.view='members';
  render();
}
function kembaliDariDetailAnggota(){
  const tujuan=viewDetailDikenal(S.detailReturnView)?S.detailReturnView:(viewDetailDikenal(S.detailOrigin)?S.detailOrigin:'members');
  S.detail=null;S.idPhoto=null;S.detailOrigin=null;S.detailReturnView=null;
  S.view=tujuan;
  if(typeof simpanViewTerakhir==='function')simpanViewTerakhir(tujuan);
  render();
}
function whatsappUrl(value){
  const raw=String(value||'').trim();
  let number=raw.replace(/\D/g,'');
  if(raw.startsWith('00'))number=number.slice(2);
  else if(!raw.startsWith('+')&&number.startsWith('0'))number='62'+number.slice(1);
  else if(!raw.startsWith('+')&&!number.startsWith('62')&&!number.startsWith('81'))number='62'+number;
  return number.length>=8&&number.length<=15?'https://wa.me/'+number:'';
}
function socialUrl(platform,value){
  const raw=String(value||'').trim();
  if(!raw)return '';
  if(/^https?:\/\//i.test(raw)){
    try{
      const url=new URL(raw);
      const hosts={facebook:['facebook.com','www.facebook.com','m.facebook.com'],instagram:['instagram.com','www.instagram.com'],tiktok:['tiktok.com','www.tiktok.com','vm.tiktok.com']};
      if(url.protocol==='http:')url.protocol='https:';
      return url.protocol==='https:'&&hosts[platform]?.includes(url.hostname.toLowerCase())?url.href:'';
    }catch(error){return ''}
  }
  const handle=raw.replace(/^@/,'').trim();
  if(!handle)return '';
  if(platform==='facebook')return /\s/.test(handle)?'https://www.facebook.com/search/top/?q='+encodeURIComponent(handle):'https://www.facebook.com/'+encodeURIComponent(handle);
  if(platform==='instagram')return 'https://www.instagram.com/'+encodeURIComponent(handle.toLowerCase())+'/';
  return 'https://www.tiktok.com/@'+encodeURIComponent(handle.toLowerCase());
}
function memberValue(key,value){
  if(value==null||value==='')return '';
  const phones=['wa','hp_pengurus','hp_ortu'];
  const platforms={facebook:'facebook',instagram:'instagram',tiktok:'tiktok'};
  const href=phones.includes(key)?whatsappUrl(value):platforms[key]?socialUrl(platforms[key],value):'';
  const text=String(value).toUpperCase();
  return href?h('a',{class:'member-contact-link',href,target:'_blank',rel:'noopener noreferrer'},text):text;
}
