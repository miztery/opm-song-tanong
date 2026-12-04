import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Midi } from '@tonejs/midi'
import { Music2, Play, Pause, SkipForward, RotateCcw, Trophy, Users, Timer, SlidersHorizontal, Plus, Trash2, Volume2, Sparkles, Disc3, Check, X, Settings2, AudioLines } from 'lucide-react'
import './styles.css'

const STARTER = [
  { id: 'demo-1', title: 'Practice Melody 01', artist: 'Original demo', notes: [60,64,67,67,69,67,64,62], bpm: 108, category: 'Warm-up', demo: true },
  { id: 'demo-2', title: 'Practice Melody 02', artist: 'Original demo', notes: [67,67,69,72,71,69,67,64], bpm: 96, category: 'Warm-up', demo: true },
  { id: 'demo-3', title: 'Practice Melody 03', artist: 'Original demo', notes: [60,62,64,67,64,62,60,55], bpm: 120, category: 'Warm-up', demo: true },
]
const STORE = 'opm-song-tanong-v1'
const midiHz = n => 440 * Math.pow(2, (n - 69) / 12)
const readStore = () => { try { const v = JSON.parse(localStorage.getItem(STORE)); return v?.songs?.length ? v : null } catch { return null } }

function App() {
  const saved = useMemo(readStore, [])
  const [songs, setSongs] = useState(saved?.songs || STARTER)
  const [teams, setTeams] = useState(saved?.teams || [{ name: 'TEAM A', score: 0 }, { name: 'TEAM B', score: 0 }])
  const [round, setRound] = useState(0)
  const [current, setCurrent] = useState(null)
  const [revealed, setRevealed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [seconds, setSeconds] = useState(20)
  const [timeLeft, setTimeLeft] = useState(20)
  const [duration, setDuration] = useState(20)
  const [activeTeam, setActiveTeam] = useState(0)
  const [used, setUsed] = useState([])
  const [volume, setVolume] = useState(65)
  const [tab, setTab] = useState('game')
  const [showAdd, setShowAdd] = useState(false)
  const [toast, setToast] = useState('')
  const [form, setForm] = useState({ title: '', artist: '', notes: '', bpm: 110, category: 'OPM' })
  const audioRef = useRef({ ctx: null, timers: [], gain: null })
  const timerRef = useRef(null)

  useEffect(() => { localStorage.setItem(STORE, JSON.stringify({ songs, teams })) }, [songs, teams])
  useEffect(() => {
    if (!playing) return
    timerRef.current = setInterval(() => setTimeLeft(v => { if (v <= 1) { setPlaying(false); return 0 } return v - 1 }), 1000)
    return () => clearInterval(timerRef.current)
  }, [playing])
  useEffect(() => () => stopAudio(), [])

  function stopAudio() {
    const a = audioRef.current
    a.timers.forEach(clearTimeout); a.timers = []
    if (a.ctx) { try { a.ctx.close() } catch {} }
    audioRef.current = { ctx: null, timers: [], gain: null }
    setPlaying(false)
  }
  async function playMelody(song = current) {
    if (!song?.notes?.length) { setToast('This song has no playable notes. Re-import the MIDI file and check that it contains note events.'); return }
    if (volume === 0) { setToast('Volume is set to 0%. Increase the volume slider and press Play.'); return }
    stopAudio()
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) {
      setToast('This browser does not support Web Audio. Please try the latest Chrome or Edge.')
      return
    }
    const ctx = new AudioContextClass()
    // Resume a suspended browser audio context from the Play button gesture.
    try { if (ctx.state !== 'running') await ctx.resume() } catch (error) {
      setToast('Audio is blocked by the browser. Allow sound for this site, then press Play again.')
      try { await ctx.close() } catch {}
      return
    }
    const master = ctx.createGain()
    master.gain.value = volume / 100 * 0.28
    master.connect(ctx.destination)
    audioRef.current = { ctx, timers: [], gain: master }
    const beat = 60 / (song.bpm || 110)
    // Imported MIDI files keep their original note timing and durations.
    // Manually entered note lists use an even, simple rhythm.
    const events = song.events?.length
      ? song.events
      : song.notes.map((midi, i) => ({ midi, time: i * beat * 0.72, duration: beat * 0.58 }))
    events.forEach(note => {
      const start = ctx.currentTime + Math.max(0, note.time || 0)
      const noteDuration = Math.max(0.08, note.duration || beat * 0.58)
      const osc = ctx.createOscillator(), env = ctx.createGain()
      osc.type = 'triangle'; osc.frequency.value = midiHz(note.midi)
      env.gain.setValueAtTime(0, start)
      env.gain.linearRampToValueAtTime(0.8, start + 0.025)
      env.gain.setTargetAtTime(0.001, start + Math.max(0.035, noteDuration - 0.06), 0.025)
      osc.connect(env); env.connect(master)
      osc.start(start); osc.stop(start + noteDuration)
    })
    const total = Math.max(...events.map(n => (n.time || 0) + (n.duration || beat * 0.58))) * 1000 + 250
    audioRef.current.timers.push(setTimeout(async () => {
      try { if (ctx.state !== 'closed') await ctx.close() } catch {}
      if (audioRef.current.ctx === ctx) audioRef.current.ctx = null
      setPlaying(false)
    }, total))
    setPlaying(true)
  }
  function chooseSong() {
    stopAudio()
    const available = songs.filter(s => !used.includes(s.id))
    const pool = available.length ? available : songs
    if (!pool.length) { setToast('Add a melody to start playing.'); return }
    const pick = pool[Math.floor(Math.random() * pool.length)]
    setCurrent(pick); setUsed(available.length ? [...used, pick.id] : [pick.id])
    setRevealed(false); setRound(r => r + 1); setTimeLeft(seconds); setPlaying(false)
  }
  function startTimer() { setTimeLeft(seconds); setPlaying(true) }
  function addPoint(team) { setTeams(t => t.map((x,i) => i === team ? { ...x, score: x.score + 1 } : x)) }
  function updateTeam(i, key, val) { setTeams(t => t.map((x,j) => i === j ? { ...x, [key]: val } : x)) }
  function addSong(e) {
    e.preventDefault()
    const notes = form.notes.split(/[,\s]+/).map(Number).filter(n => Number.isInteger(n) && n >= 24 && n <= 108)
    if (!form.title.trim() || notes.length < 3) { setToast('Enter a title and at least 3 valid MIDI notes.'); return }
    setSongs(s => [...s, { ...form, id: crypto.randomUUID(), notes, bpm: Number(form.bpm) || 110, demo: false }])
    setForm({ title: '', artist: '', notes: '', bpm: 110, category: 'OPM' }); setShowAdd(false); setToast('Melody added to your library.')
  }
  async function importMidiFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const buffer = await file.arrayBuffer()
      const midiFile = new Midi(buffer)
      const events = midiFile.tracks.flatMap(track =>
        track.notes.map(note => ({
          midi: note.midi,
          time: note.time,
          duration: note.duration
        }))
      ).sort((a, b) => a.time - b.time)
      if (!events.length) throw new Error('No playable notes were found in this MIDI file.')
      const title = file.name.replace(/\.mid(i)?$/i, '').replace(/[_-]+/g, ' ').trim() || 'Untitled MIDI'
      const song = {
        id: crypto.randomUUID(),
        title,
        artist: 'Imported MIDI',
        notes: events.map(note => note.midi),
        events,
        bpm: Math.round(midiFile.header.tempos?.[0]?.bpm || 110),
        category: 'OPM',
        sourceFile: file.name,
        demo: false
      }
      setSongs(currentSongs => [...currentSongs, song])
      setToast(`Imported "${title}" — ${events.length} MIDI notes.`)
    } catch (error) {
      setToast(error.message || 'Could not read this MIDI file.')
    } finally {
      e.target.value = ''
    }
  }
  function removeSong(id) { setSongs(s => s.filter(x => x.id !== id)); if (current?.id === id) { stopAudio(); setCurrent(null) } }
  function resetGame() { stopAudio(); setTeams(t => t.map(x => ({ ...x, score: 0 }))); setRound(0); setCurrent(null); setUsed([]); setRevealed(false); setTimeLeft(seconds) }
  const winner = teams[0].score === teams[1].score ? 'TIED GAME' : `${teams[teams[0].score > teams[1].score ? 0 : 1].name} LEADS`
  const updateDuration = v => { setSeconds(v); setTimeLeft(v) }

  return <div className="app-shell">
    <div className="glow glow-a"/><div className="glow glow-b"/>
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Music2 size={22}/></div><div><div className="brand-name">SONG<span>TANONG</span></div><div className="brand-sub">THE OPM MELODY CHALLENGE</div></div></div>
      <div className="top-actions"><span className="live-pill"><i/> GAME NIGHT MODE</span><button className="icon-btn" title="Reset game" onClick={resetGame}><RotateCcw size={17}/></button></div>
    </header>
    <main>
      <section className="hero">
        <div className="eyebrow"><Sparkles size={14}/> FILIPINO MUSIC • FRIENDS • FUN</div>
        <h1>NAME THAT <span>MELODY.</span></h1>
        <p>Hear the tune. Beat the clock. Own the OPM crown.</p>
      </section>
      <nav className="tabs">
        <button className={tab==='game'?'active':''} onClick={()=>setTab('game')}><Disc3 size={16}/> Game stage</button>
        <button className={tab==='library'?'active':''} onClick={()=>setTab('library')}><Music2 size={16}/> Song library <b>{songs.length}</b></button>
        <button className={tab==='settings'?'active':''} onClick={()=>setTab('settings')}><Settings2 size={16}/> Settings</button>
      </nav>

      {tab === 'game' && <div className="game-layout">
        <section className="stage panel">
          <div className="stage-top"><span className="round-tag">ROUND {String(round || 1).padStart(2,'0')}</span><span className="stage-status"><span className="pulse"/> {current ? 'READY TO PLAY' : 'AWAITING FIRST SONG'}</span></div>
          <div className="record-wrap"><div className={`record ${playing?'spinning':''}`}><div className="record-grooves"/><div className="record-label"><Music2 size={27}/><small>OPM</small></div></div><div className="soundwave">{Array.from({length:29},(_,i)=><i key={i} style={{'--h':`${18+((i*17)%48)}px`,'--d':`${(i%7)*.08}s`}}/>)}</div></div>
          <div className="mystery">{revealed && current ? <><div className="reveal-label">THE ANSWER IS</div><h2>{current.title}</h2><p>{current.artist || 'Artist not specified'}</p></> : <><div className="mystery-icon"><AudioLines size={24}/></div><h2>{current ? 'WHAT SONG IS THIS?' : 'READY, PLAYERS?'}</h2><p>{current ? 'Listen closely and name that OPM melody.' : 'Choose a song to start your first round.'}</p></>}</div>
          <div className="play-controls">
            <button className="play-button" disabled={!current} onClick={()=>playing?stopAudio():playMelody()}>{playing?<Pause size={21} fill="currentColor"/>:<Play size={21} fill="currentColor"/>}<span>{playing?'STOP MELODY':'PLAY MELODY'}</span></button>
            <button className="secondary-btn" disabled={!current} onClick={()=>playMelody()}><RotateCcw size={17}/> Replay</button>
          </div>
          <div className="stage-bottom"><span><Volume2 size={15}/> VOLUME</span><input aria-label="Volume" type="range" min="0" max="100" value={volume} onChange={e=>setVolume(+e.target.value)}/><span>{volume}%</span></div>
        </section>

        <aside className="side-column">
          <section className="panel timer-panel">
            <div className="panel-heading"><div><Timer size={17}/> <b>GUESSING TIMER</b></div><span>{timeLeft}s</span></div>
            <div className="timer-number">{String(timeLeft).padStart(2,'0')}<small>SEC</small></div>
            <div className="timer-track"><i style={{width:`${timeLeft/seconds*100}%`}}/></div>
            <button className="wide-outline" onClick={startTimer}><Play size={15}/> START {seconds}-SECOND TIMER</button>
          </section>
          <section className="panel turn-panel">
            <div className="panel-heading"><div><Users size={17}/> <b>WHO'S GUESSING?</b></div></div>
            <div className="team-select">{teams.map((t,i)=><button key={i} className={activeTeam===i?'selected':''} onClick={()=>setActiveTeam(i)}><span className={`team-dot dot-${i}`}/>{t.name}</button>)}</div>
            <button className="award-btn" disabled={!current} onClick={()=>addPoint(activeTeam)}><Trophy size={17}/> AWARD POINT TO {teams[activeTeam].name}</button>
          </section>
          <section className="panel answer-panel">
            <div className="panel-heading"><div><Check size={17}/> <b>HOST CONTROLS</b></div></div>
            <button className="wide-outline" disabled={!current} onClick={()=>{stopAudio();setRevealed(v=>!v)}}>{revealed?<X size={15}/>:<Check size={15}/>} {revealed?'HIDE ANSWER':'REVEAL ANSWER'}</button>
            <button className="next-btn" onClick={chooseSong}><SkipForward size={18}/> NEXT SONG</button>
          </section>
        </aside>
      </div>}

      {tab === 'game' && <section className="scoreboard panel">
        <div className="score-head"><div><Trophy size={18}/><b>LIVE SCOREBOARD</b></div><span>{winner}</span></div>
        <div className="scores">{teams.map((t,i)=><div className={`score-card ${i===activeTeam?'score-active':''}`} key={i}><div className="score-team"><i className={`team-dot dot-${i}`}/>{t.name}</div><div className="score-value">{t.score.toString().padStart(2,'0')}</div><div className="score-actions"><button onClick={()=>updateTeam(i,'score',Math.max(0,t.score-1))}>−</button><button onClick={()=>addPoint(i)}>+</button></div></div>)}</div>
      </section>}

      {tab === 'library' && <section className="panel library-panel">
        <div className="section-title"><div><h2>SONG LIBRARY</h2><p>Manage the melodies for your game.</p></div><div className="library-actions"><label className="upload-midi-btn"><Music2 size={16}/> UPLOAD .MID<input type="file" accept=".mid,.midi,audio/midi,audio/x-midi" onChange={importMidiFile}/></label><button className="next-btn compact" onClick={()=>setShowAdd(v=>!v)}><Plus size={17}/> ADD NOTES</button></div></div>
        {showAdd && <form className="add-form" onSubmit={addSong}>
          <label>Song title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Enter song title"/></label>
          <label>Artist<input value={form.artist} onChange={e=>setForm({...form,artist:e.target.value})} placeholder="Artist / band"/></label>
          <label className="full">MIDI notes (numbers separated by commas)<textarea required value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Example: 60, 64, 67, 69, 67, 64"/></label>
          <label>Tempo (BPM)<input type="number" min="50" max="200" value={form.bpm} onChange={e=>setForm({...form,bpm:e.target.value})}/></label>
          <label>Category<input value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label>
          <div className="form-note full">Note map: 60 = C4 (middle C), 62 = D4, 64 = E4, 65 = F4, 67 = G4, 69 = A4. Add only melodies you own or are authorized to use.</div>
          <div className="form-actions full"><button type="button" className="secondary-btn" onClick={()=>setShowAdd(false)}>Cancel</button><button className="next-btn" type="submit"><Plus size={16}/> SAVE MELODY</button></div>
        </form>}
        <div className="song-list">{songs.map((s,i)=><div className="song-row" key={s.id}><div className="song-index">{String(i+1).padStart(2,'0')}</div><div className="song-info"><b>{s.title}</b><span>{s.artist || 'Unknown artist'} · {s.notes.length} notes · {s.bpm} BPM{s.sourceFile ? ` · ${s.sourceFile}` : ''}</span></div><span className="song-category">{s.demo?'DEMO':(s.category||'OPM')}</span><button className="mini-icon" title="Preview melody" onClick={()=>playMelody(s)}><Play size={15}/></button><button className="mini-icon danger" title="Delete melody" onClick={()=>removeSong(s.id)}><Trash2 size={15}/></button></div>)}</div>
        <div className="library-foot">Your library is saved in this browser on this device. Starter tracks are original practice melodies, not commercial OPM songs.</div>
      </section>}

      {tab === 'settings' && <section className="panel settings-panel">
        <div className="section-title"><div><h2>GAME SETTINGS</h2><p>Set up your teams and round timing.</p></div><SlidersHorizontal size={22}/></div>
        <div className="settings-grid">
          {teams.map((t,i)=><label key={i}>TEAM {i+1} NAME<input value={t.name} onChange={e=>updateTeam(i,'name',e.target.value.toUpperCase())}/></label>)}
          <label>GUESSING TIME<select value={seconds} onChange={e=>updateDuration(+e.target.value)}><option value="10">10 seconds</option><option value="15">15 seconds</option><option value="20">20 seconds</option><option value="30">30 seconds</option><option value="45">45 seconds</option><option value="60">60 seconds</option></select></label>
        </div>
        <div className="settings-tip"><Sparkles size={18}/><span><b>Host tip:</b> Use one laptop connected to speakers. Keep the answer hidden from players, and let the host award points after each correct guess.</span></div>
        <button className="reset-btn" onClick={resetGame}><RotateCcw size={16}/> RESET SCORES & GAME</button>
      </section>}
    </main>
    <footer><div className="footer-brand"><Music2 size={15}/> SONGTANONG</div><span>MADE FOR OPM LOVERS · PLAY FAIR, SING LOUD</span><span>V1.0</span></footer>
    {toast && <div className="toast" onClick={()=>setToast('')}>{toast} <X size={14}/></div>}
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
