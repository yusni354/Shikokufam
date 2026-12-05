/* ===== Tombol Unggah V2 =====
   Pola tombol unggah beranimasi: tombol/area unggah berubah bentuk
   mengikuti tahap unggahan dengan gerakan halus (morph bentuk + warna).
   1) Diam: pil berikon awan-unggah + label ajakan Bahasa Indonesia,
      ikon berkas melayang pelan naik-turun di sudut atas tombol.
   2) Berkas diseret ke atasnya (desktop): label berubah menjadi
      "Lepaskan untuk mengunggah" dan tampilan meredup kehijauan.
   3) Mengunggah: chip nama berkas + angka persen naik + bilah hijau
      memenuhi tombol mengikuti progres SUNGGUHAN dari proses unggah
      yang sudah ada (dilaporkan lewat objek status bersama).
   4) Selesai: tombol hijau penuh "✓ Terunggah" + letupan partikel
      kecil di sekitar tombol, lalu kembali ke keadaan awal.
   Pemicu nyata: seret-tempel (drag & drop) di desktop; ketuk tombol
   untuk memilih berkas seperti biasa (HP maupun desktop).
   Komponen ini HANYA tampilan & interaksi: berkas tetap diunggah dan
   disimpan oleh fungsi unggah lama di tiap halaman, persis seperti
   sebelumnya. Objek status bersama berbentuk
   {status:'uploading'|'success'|'error', progress:0-100, fileName}
   dan dibaca komponen lewat fungsi ambilStatus milik tiap tempat. */

/* Letupan partikel kecil saat unggahan selesai (sekali per keberhasilan). */
function uv2Letupan(el){
  if(!el||el._uv2LetupAktif)return;
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  el._uv2LetupAktif=true;
  const pola=[[-46,-30],[38,-38],[58,6],[-58,2],[-30,26],[30,30],[0,-48],[52,-20],[-52,-18],[12,34]];
  const warna=['#2fbf71','#57cc6f','#2f8fc1','#f2b544'];
  pola.forEach((p,i)=>{
    const s=document.createElement('span');
    s.className='uv2-partikel';
    s.style.setProperty('--dx',p[0]+'px');
    s.style.setProperty('--dy',p[1]+'px');
    s.style.background=warna[i%warna.length];
    el.append(s);
    setTimeout(()=>s.remove(),950);
  });
  setTimeout(()=>{el._uv2LetupAktif=false},1000);
}
/* Terapkan satu objek status ke tampilan tombol. DOM ditulis langsung
   (tanpa gambar ulang halaman) supaya bilah progres bergerak mulus. */
function uv2Terapkan(el,st){
  const fill=el.querySelector('.uv2-fill'),chipNama=el.querySelector('.uv2-chip-nama'),persen=el.querySelector('.uv2-persen');
  if(!fill)return;
  const tahap=!st?'diam':st.status==='uploading'?'unggah':st.status==='success'?'selesai':'diam';
  if(tahap==='unggah'){
    el._uv2SelesaiUntuk=null;
    if(el._uv2Tahap!=='unggah'){
      el._uv2Tahap='unggah';
      clearTimeout(el._uv2TimerSelesai);
      el.classList.add('uv2-mengunggah');el.classList.remove('uv2-selesai');
      el._uv2Persen=-1;
    }
    if(chipNama&&st.fileName&&chipNama.textContent!==st.fileName)chipNama.textContent=st.fileName;
    const p=st.progress==null?null:Math.max(0,Math.min(100,Math.round(st.progress)));
    if(p!=null&&el._uv2Persen!==p){
      el._uv2Persen=p;
      fill.style.width=p+'%';
      if(persen)persen.textContent=p+'%';
    }
    return;
  }
  if(tahap==='selesai'){
    if(el._uv2SelesaiUntuk===st)return;
    el._uv2SelesaiUntuk=st;
    el._uv2Tahap='selesai';el._uv2Persen=100;
    el.classList.remove('uv2-mengunggah');el.classList.add('uv2-selesai');
    fill.style.width='100%';
    uv2Letupan(el);
    clearTimeout(el._uv2TimerSelesai);
    el._uv2TimerSelesai=setTimeout(()=>{
      if(el._uv2Tahap==='selesai'){
        el._uv2Tahap='diam';el._uv2Persen=-1;
        el.classList.remove('uv2-selesai');
        fill.style.width='0%';
      }
    },1900);
    return;
  }
  el._uv2SelesaiUntuk=null;
  if(el._uv2Tahap!=='diam'){
    el._uv2Tahap='diam';el._uv2Persen=-1;
    clearTimeout(el._uv2TimerSelesai);
    el.classList.remove('uv2-mengunggah','uv2-selesai');
    fill.style.width='0%';
  }
}
/* Segarkan semua Tombol Unggah V2 yang sedang tampil dari statusnya
   masing-masing. Dipanggil fungsi unggah setiap persen berubah. */
function uv2Segarkan(){
  document.querySelectorAll('.uv2').forEach(el=>{
    if(typeof el._uv2Status==='function'){
      try{uv2Terapkan(el,el._uv2Status())}catch(e){/* status tidak siap: abaikan */}
    }
  });
}
/* Pembangun tombol/area unggah V2.
   opsi: {label, sub, accept, capture, multiple, besar, ikon,
          status: ()=>objekStatus|null, onFiles: (FileList)=>void}
   - besar: varian area lebar (pengganti drop-zone lama).
   - tanpa besar: varian pil ringkas untuk baris tombol formulir. */
function tombolUnggahV2(opsi){
  const o=opsi||{};
  const input=h('input',{type:'file',style:'display:none'});
  if(o.accept)input.setAttribute('accept',o.accept);
  if(o.capture)input.setAttribute('capture','environment');
  if(o.multiple)input.setAttribute('multiple','');
  const fill=h('span',{class:'uv2-fill'});
  const ikon=h('span',{class:'uv2-ikon'},icon(o.ikon||'uploadCloud',o.besar?26:18));
  const teks=h('span',{class:'uv2-teks'},o.label||'Unggah berkas');
  const chipNama=h('span',{class:'uv2-chip-nama'},'');
  const chip=h('span',{class:'uv2-chip'},icon('file',13),chipNama);
  const persen=h('span',{class:'uv2-persen'},'0%');
  const centang=h('span',{class:'uv2-centang'},icon('check',16),document.createTextNode(' Terunggah'));
  const isiAnak=[ikon,teks,chip,persen,centang];
  if(o.sub)isiAnak.push(h('small',{class:'uv2-sub'},o.sub));
  const isi=h('span',{class:'uv2-isi'},...isiAnak);
  const melayang=h('span',{class:'uv2-melayang'},icon('file',o.besar?22:15));
  const el=h('div',{class:'uv2'+(o.besar?' uv2-besar':' uv2-ringkas'),role:'button',tabindex:'0','aria-label':o.label||'Unggah berkas'},fill,isi,melayang,input);
  el._uv2Status=typeof o.status==='function'?o.status:()=>null;
  const sedangUnggah=()=>{const st=el._uv2Status();return !!(st&&st.status==='uploading')};
  const pilih=()=>{if(!sedangUnggah())input.click()};
  el.addEventListener('click',e=>{if(e.target!==input)pilih()});
  el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pilih()}});
  input.addEventListener('click',e=>e.stopPropagation());
  input.addEventListener('change',()=>{
    /* Salin berkas terpilih ke array biasa SEBELUM input dikosongkan:
       input.files adalah daftar HIDUP milik input itu sendiri, jadi
       menetapkan input.value='' mengosongkan daftar yang sama dan
       berkas terpilih hilang sebelum sempat dibaca — unggahan tidak
       pernah mulai walau pengguna sudah memilih / mengambil foto.
       Sesudah disalin, input dikosongkan seperti biasa supaya berkas
       yang sama bisa dipilih lagi lain kali. */
    const files=Array.from(input.files||[]);
    input.value='';
    if(files.length&&typeof o.onFiles==='function')o.onFiles(files);
  });
  const teksAsli=teks.textContent;
  const modeSeret=aktif=>{
    el.classList.toggle('uv2-seret',aktif);
    if(!sedangUnggah())teks.textContent=aktif?'Lepaskan untuk mengunggah':teksAsli;
  };
  ['dragenter','dragover'].forEach(ev=>el.addEventListener(ev,e=>{e.preventDefault();if(!sedangUnggah())modeSeret(true)}));
  el.addEventListener('dragleave',()=>modeSeret(false));
  el.addEventListener('drop',e=>{
    e.preventDefault();
    modeSeret(false);
    if(!sedangUnggah()&&e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files.length&&typeof o.onFiles==='function')o.onFiles(e.dataTransfer.files);
  });
  uv2Terapkan(el,el._uv2Status());
  return el;
}
