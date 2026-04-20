import {useState} from 'react';
import './App.css';

function App() {

    const [fazeHry, setFazeHry] = useState('lobby');
    const [vyrazenaCisla, setVyrazenaCisla] = useState([]);
    const [tajneCislo, setTajneCislo] = useState('');
    const [pokusy, setPokusy] = useState([]);
    const [aktualniPokus, setAktualniPokus] = useState('');

    return (
        <div>
            <h1>Býk a Kráva</h1>

            {fazeHry === 'lobby' && (
                <div>
                    <h2>Vítejte ve hře!</h2>
                    <button onClick={() => setFazeHry('cekarna')}>Vytvořit hru (Hráč 1)</button>
                    <button onClick={() => setFazeHry('hra')}>Připojit se (Hráč 2)</button>
                </div>
            )}

            {fazeHry === 'cekarna' && (
                <div>
                    <h2>Čekárna</h2>
                    <p>Čekám na protihráče...</p>
                    <button onClick={() => setFazeHry('zadavani-hesla')}>Simulovat připojení kámoše</button>
                </div>
            )}

            {fazeHry === 'zadavani-hesla' && (
                <div>
                    <h2>Zadání tajného čísla</h2>
                    <p>Zadej číslo, které bude protihráč hádat:</p>
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        margin: '0 auto',
                        height: '50px',
                        width: '100px',
                        marginBottom: '20px'
                    }}>
                        <input type="text" inputMode="numeric"
                               maxLength={3}
                               value={tajneCislo}
                               onChange={(e) => setTajneCislo(e.target.value.replace(/[^0-9]/g, ''))}
                               style={{border: '3px solid', width: '100%', textAlign: 'center'}}
                        />
                    </div>
                    <button
                        onClick={() => setFazeHry('hra')}
                        disabled={tajneCislo.length !== 3}
                    >
                        Potvrdit a začít hru
                    </button>
                </div>
            )}

            {fazeHry === 'hra' && (
                <div>
                    <h2>Bojiště</h2>
                    <p>Tady se bude hádat číslo!</p>
                    <p>Vlož číslo:</p>
                    <div id="vlozeni_cisla" style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        margin: '0 auto',
                        height: '50px',
                        gap: '10px'
                    }}>
                        <input
                            type="text"
                            inputMode="numeric"
                            maxLength={3}
                            value={aktualniPokus}
                            onChange={(e) => {
                                setAktualniPokus(e.target.value.replace(/[^0-9]/g, ''));
                            }}
                            style={{
                                border: '3px solid',
                                width: '100px',
                                height: '100%',
                                textAlign: 'center',
                                boxSizing: 'border-box'
                            }}
                        />
                        <button
                            disabled={aktualniPokus.length !== 3}
                            onClick={() => {
                                setPokusy([...pokusy, aktualniPokus]);
                                setAktualniPokus('');
                            }}
                            style={{height: '100%'}}
                        >
                            Hádat
                        </button>
                    </div>

                    {/* Výpis historie pokusů */}

                    <div style={{display: 'flex', gap: '5px', marginBottom: '20px', marginTop: '20px'}}>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((cislo) => {
                            const jeVyrazene = vyrazenaCisla.includes(cislo);
                            return (
                                <button
                                    key={cislo}
                                    onClick={() => {
                                        if (jeVyrazene) {
                                            setVyrazenaCisla(vyrazenaCisla.filter((c) => c !== cislo));
                                        } else {
                                            setVyrazenaCisla([...vyrazenaCisla, cislo]);
                                        }
                                    }}
                                    style={{
                                        opacity: jeVyrazene ? 0.3 : 1,
                                        textDecoration: jeVyrazene ? 'line-through' : 'none',
                                        cursor: 'pointer'
                                    }}
                                >
                                    {cislo}
                                </button>
                            );
                        })}
                    </div>
                    <div style={{
                        marginTop: '20px',
                        marginBottom: '20px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '5px'
                    }}>
                        {pokusy.map((pokus, index) => (
                            <div key={index} style={{
                                display: 'flex',
                                gap: '20px',
                                alignItems: 'center',
                                padding: '5px 10px',
                                border: '1px solid #ccc',
                                borderRadius: '5px',
                                minWidth: '200px',
                                justifyContent: 'space-between'
                            }}>
                                <span style={{fontSize: '1.2em', fontWeight: 'bold'}}>{pokus}</span>
                                <span style={{
                                    fontSize: '0.9em',
                                    color: '#666'
                                }}>Býci: 0, Krávy: 0</span>
                            </div>
                        ))}
                    </div>

                    <button onClick={() => setFazeHry('lobby')}>Konec hry (zpět do lobby)</button>
                </div>
            )}
        </div>
    );
}

export default App;