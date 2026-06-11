import { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import './App.css';

const SUPABASE_URL = 'https://xanscdqpolbameokxmcl.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhhbnNjZHFwb2xiYW1lb2t4bWNsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2ODU0MjEsImV4cCI6MjA5MjI2MTQyMX0.7gthkQFNaYEcdAxUUcHLdPY4wUrqV8y40u0BdjiG5XY';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function volej(funkce, telo) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${funkce}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(telo),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Chyba serveru');
  return data;
}

function App() {
  const [fazeHry, setFazeHry] = useState('lobby');
  const [hrac, setHrac] = useState(() => sessionStorage.getItem('hrac'));
  const [hraId, setHraId] = useState(() => sessionStorage.getItem('hraId'));
  const [kod, setKod] = useState(() => sessionStorage.getItem('kod') || '');
  const [kodInput, setKodInput] = useState('');
  const [tajneCislo, setTajneCislo] = useState('');
  const [aktualniPokus, setAktualniPokus] = useState('');
  const [pokusy, setPokusy] = useState([]);
  const [naTahu, setNaTahu] = useState('hrac1');
  const [vitez, setVitez] = useState(null);
  const [vyrazenaCisla, setVyrazenaCisla] = useState([]);
  const [chyba, setChyba] = useState(null);
  const [nacitani, setNacitani] = useState(false);
  const kanalRef = useRef(null);

  useEffect(() => {
    const savedHraId = sessionStorage.getItem('hraId');
    const savedHrac = sessionStorage.getItem('hrac');
    if (savedHraId && savedHrac) {
      obnovStav(savedHraId, savedHrac);
    }
  }, []);

  useEffect(() => {
    if (!hraId) return;
    if (kanalRef.current) supabase.removeChannel(kanalRef.current);

    const kanal = supabase
      .channel(`hra-${hraId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hry', filter: `id=eq.${hraId}` }, ({ new: hra }) => {
        setNaTahu(hra.na_tahu);
        setVitez(hra.vitez);
        if (hra.stav === 'zadavani') setFazeHry(prev => prev === 'cekani_na_hrace2' ? 'zadavani' : prev);
        if (hra.stav === 'hra') setFazeHry(prev => (prev === 'zadavani' || prev === 'cekani_na_start') ? 'hra' : prev);
        if (hra.stav === 'konec') setFazeHry('konec');
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pokusy', filter: `hra_id=eq.${hraId}` }, ({ new: pokus }) => {
        setPokusy(prev => [...prev, pokus]);
      })
      .subscribe();

    kanalRef.current = kanal;
    return () => supabase.removeChannel(kanal);
  }, [hraId]);

  async function obnovStav(savedHraId, savedHrac) {
    const { data: hra } = await supabase.from('hry').select('*').eq('id', savedHraId).single();
    if (!hra) { resetujHru(); return; }

    const { data: existPokusy } = await supabase
      .from('pokusy').select('*').eq('hra_id', savedHraId).order('created_at');

    setNaTahu(hra.na_tahu);
    setVitez(hra.vitez);
    if (existPokusy) setPokusy(existPokusy);

    const cisloZadano = sessionStorage.getItem(`cz_${savedHraId}_${savedHrac}`);
    if (hra.stav === 'konec') setFazeHry('konec');
    else if (hra.stav === 'hra') setFazeHry('hra');
    else if (hra.stav === 'zadavani') setFazeHry(cisloZadano ? 'cekani_na_start' : 'zadavani');
    else if (hra.stav === 'cekani' && savedHrac === 'hrac1') setFazeHry('cekani_na_hrace2');
  }

  function ulozSession(hraIdVal, hracVal, kodVal) {
    sessionStorage.setItem('hraId', hraIdVal);
    sessionStorage.setItem('hrac', hracVal);
    if (kodVal) sessionStorage.setItem('kod', kodVal);
    setHraId(hraIdVal);
    setHrac(hracVal);
    if (kodVal) setKod(kodVal);
  }

  function resetujHru() {
    sessionStorage.removeItem('hraId');
    sessionStorage.removeItem('hrac');
    sessionStorage.removeItem('kod');
    if (kanalRef.current) { supabase.removeChannel(kanalRef.current); kanalRef.current = null; }
    setHraId(null); setHrac(null); setKod(''); setKodInput('');
    setFazeHry('lobby'); setPokusy([]); setVitez(null);
    setNaTahu('hrac1'); setVyrazenaCisla([]); setChyba(null);
  }

  async function vytvorHru() {
    setNacitani(true); setChyba(null);
    try {
      const data = await volej('vytvor-hru', {});
      ulozSession(data.id, 'hrac1', data.kod);
      setFazeHry('cekani_na_hrace2');
    } catch (e) { setChyba(e.message); }
    finally { setNacitani(false); }
  }

  async function pridejSe() {
    setNacitani(true); setChyba(null);
    try {
      const data = await volej('pridej-se', { kod: kodInput });
      ulozSession(data.hra_id, 'hrac2', null);
      setFazeHry('zadavani');
    } catch (e) { setChyba(e.message); }
    finally { setNacitani(false); }
  }

  async function nastavCislo() {
    setNacitani(true); setChyba(null);
    try {
      await volej('nastav-cislo', { hra_id: hraId, hrac, cislo: tajneCislo });
      sessionStorage.setItem(`cz_${hraId}_${hrac}`, '1');
      setTajneCislo('');
      setFazeHry('cekani_na_start');
    } catch (e) { setChyba(e.message); }
    finally { setNacitani(false); }
  }

  async function hadej() {
    setNacitani(true); setChyba(null);
    try {
      await volej('hadej', { hra_id: hraId, hrac, cislo: aktualniPokus });
      setAktualniPokus('');
    } catch (e) { setChyba(e.message); }
    finally { setNacitani(false); }
  }

  const jeTvujTah = naTahu === hrac;

  const SeznamPokusu = () => (
    <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
      {[...pokusy].reverse().map((pokus, i) => (
        <div key={pokus.id || i} style={{
          display: 'flex', gap: '15px', alignItems: 'center',
          padding: '6px 12px', border: '1px solid #ccc', borderRadius: '5px',
          background: pokus.hrac === hrac ? '#f0f8ff' : '#fff8f0'
        }}>
          <span style={{ fontSize: '0.75em', color: '#888', minWidth: '55px' }}>
            {pokus.hrac === hrac ? 'Ty' : 'Soupeř'}
          </span>
          <span style={{ fontSize: '1.2em', fontWeight: 'bold', minWidth: '35px' }}>{pokus.cislo}</span>
          <span style={{ fontSize: '0.9em', color: '#555' }}> {pokus.byci} &nbsp;  {pokus.kravy}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div style={{ textAlign: 'center', padding: '20px', maxWidth: '500px', margin: '0 auto' }}>
      <h1>Býk a Kráva</h1>

      {chyba && (
        <div style={{ color: 'red', marginBottom: '10px', border: '1px solid red', padding: '8px', borderRadius: '5px' }}>
          {chyba}
        </div>
      )}

      {fazeHry === 'lobby' && (
        <div>
          <h2>Vítejte!</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
            <button onClick={vytvorHru} disabled={nacitani} style={{ padding: '10px 25px', fontSize: '1em' }}>
              {nacitani ? 'Vytváření...' : 'Vytvořit hru (Hráč 1)'}
            </button>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text" placeholder="Kód" value={kodInput}
                onChange={e => setKodInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                maxLength={4}
                style={{ width: '70px', textAlign: 'center', padding: '8px', border: '2px solid', fontSize: '1.1em' }}
              />
              <button onClick={pridejSe} disabled={nacitani || kodInput.length !== 4} style={{ padding: '10px 20px', fontSize: '1em' }}>
                {nacitani ? 'Připojování...' : 'Připojit se (Hráč 2)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {fazeHry === 'cekani_na_hrace2' && (
        <div>
          <h2>Čekám na soupeře...</h2>
          <p>Pošli tento kód soupeři:</p>
          <div style={{
            fontSize: '3em', fontWeight: 'bold', letterSpacing: '10px',
            margin: '20px 0', border: '3px dashed', padding: '15px', borderRadius: '10px'
          }}>
            {kod}
          </div>
          <p style={{ color: '#888', fontSize: '0.9em' }}>Stránka se automaticky aktualizuje.</p>
        </div>
      )}

      {fazeHry === 'zadavani' && (
        <div>
          <h2>Zadej své tajné číslo</h2>
          <p>Soupeř ho bude hádat. 3 cifry (0–9):</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '20px' }}>
            <input
              type="text" inputMode="numeric" pattern="\d*" maxLength={3}
              value={tajneCislo}
              onChange={e => setTajneCislo(e.target.value.replace(/[^0-9]/g, ''))}
              style={{ border: '3px solid', width: '80px', textAlign: 'center', padding: '8px', fontSize: '1.5em' }}
            />
          </div>
          <button onClick={nastavCislo} disabled={tajneCislo.length !== 3 || nacitani} style={{ padding: '10px 25px', fontSize: '1em' }}>
            {nacitani ? 'Ukládám...' : 'Potvrdit'}
          </button>
        </div>
      )}

      {fazeHry === 'cekani_na_start' && (
        <div>
          <h2>Čekám na soupeře...</h2>
          <p>Tvé tajné číslo je uloženo na serveru. Čekám až soupeř zadá své.</p>
          <p style={{ color: '#888', fontSize: '0.9em' }}>Hra začne automaticky.</p>
        </div>
      )}

      {fazeHry === 'hra' && (
        <div>
          <h2>Bojiště</h2>
          <p style={{ fontWeight: 'bold', fontSize: '1.1em', color: jeTvujTah ? 'green' : 'orange' }}>
            {jeTvujTah ? '✓ Jsi na tahu!' : '⏳ Soupeř hádá...'}
          </p>

          {jeTvujTah && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', margin: '15px 0' }}>
              <input
                type="text" inputMode="numeric" maxLength={3}
                value={aktualniPokus}
                onChange={e => setAktualniPokus(e.target.value.replace(/[^0-9]/g, ''))}
                style={{ border: '3px solid', width: '80px', height: '40px', textAlign: 'center', fontSize: '1.3em' }}
              />
              <button onClick={hadej} disabled={aktualniPokus.length !== 3 || nacitani} style={{ height: '40px', padding: '0 15px' }}>
                {nacitani ? '...' : 'Hádat'}
              </button>
            </div>
          )}

          <div style={{ display: 'flex', gap: '5px', justifyContent: 'center', margin: '15px 0', flexWrap: 'wrap' }}>
            {[0,1,2,3,4,5,6,7,8,9].map(cislo => {
              const jeVyrazene = vyrazenaCisla.includes(cislo);
              return (
                <button key={cislo}
                  onClick={() => setVyrazenaCisla(jeVyrazene ? vyrazenaCisla.filter(c => c !== cislo) : [...vyrazenaCisla, cislo])}
                  style={{ opacity: jeVyrazene ? 0.3 : 1, textDecoration: jeVyrazene ? 'line-through' : 'none', cursor: 'pointer', padding: '5px 8px' }}
                >
                  {cislo}
                </button>
              );
            })}
          </div>

          <SeznamPokusu />

          <button onClick={resetujHru} style={{ marginTop: '25px', padding: '8px 15px' }}>
            Opustit hru
          </button>
        </div>
      )}

      {fazeHry === 'konec' && (
        <div>
          <h2>{vitez === hrac ? 'Vyhráls!' : 'Prohrál jsi!'}</h2>
          <p>{vitez === hrac ? 'Uhádl jsi soupeřovo tajné číslo!' : 'Soupeř uhádl tvé tajné číslo.'}</p>
          <SeznamPokusu />
          <button onClick={resetujHru} style={{ marginTop: '25px', padding: '10px 25px', fontSize: '1em' }}>
            Nová hra
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
