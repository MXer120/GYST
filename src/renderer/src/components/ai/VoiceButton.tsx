import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import type { VoiceSettings } from '../../types'

interface Props {
  onTranscript: (text: string) => void
  onSendDirect: (text: string, voice: boolean) => void
}

export default function VoiceButton({ onTranscript, onSendDirect }: Props) {
  const [recording, setRecording] = useState(false)
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>({
    mode: 'push-to-talk', commands: [], hotkey: 'Ctrl+Shift+V', autoSend: true, pttAutoSend: true,
    inputDeviceId: '', outputDeviceId: '', deepgramKey: '', ttsEnabled: false, ttsModel: 'aura-2-arcas-en',
    voiceProvider: 'deepgram',
  })
  const settingsRef = useRef(voiceSettings)
  settingsRef.current = voiceSettings

  const onSendDirectRef = useRef(onSendDirect)
  onSendDirectRef.current = onSendDirect

  // Shared refs
  const streamRef = useRef<MediaStream | null>(null)
  const stoppingRef = useRef(false)
  const isHeldRef = useRef(false)
  const releaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wakeWordDetectedRef = useRef(false)

  // Deepgram refs
  const wsRef = useRef<WebSocket | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const contextRef = useRef<AudioContext | null>(null)
  const accumulatedRef = useRef('')
  const interimRef = useRef('')

  // Gemini refs
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  useEffect(() => {
    window.electronAPI.getVoiceSettings().then(s => {
      // Migrate old settings without voiceProvider
      if (!s.voiceProvider) s.voiceProvider = 'deepgram'
      setVoiceSettings(s)
      if (s.hotkey) {
        window.electronAPI.registerVoiceHotkey(s.hotkey).then(ok => {
          console.log('[VOICE] Hotkey registered:', s.hotkey, 'success:', ok)
          if (!ok) console.warn('[VOICE] Hotkey registration failed! Key may not be supported.')
        })
      }
    })
  }, [])

  const handleFinalResult = useCallback((transcript: string) => {
    if (!transcript) return
    const settings = settingsRef.current

    // In open-mic mode, require wake word
    if (settings.mode === 'open-mic') {
      const lower = transcript.toLowerCase()
      const wakePatterns = [/\bgyst\b/i, /\bhey gyst\b/i, /\bg\s?y\s?s\s?t\b/i, /\bget your shit together\b/i, /\bhey jarvis\b/i, /\bjarvis\b/i]
      const hasWakeWord = wakePatterns.some(p => p.test(lower))

      if (!hasWakeWord && !wakeWordDetectedRef.current) {
        console.log('[VOICE] Open-mic: no wake word detected, ignoring')
        return
      }

      // Strip wake word from transcript
      let cleaned = transcript
      for (const pattern of [/\b(hey\s+)?gyst\b/gi, /\b(hey\s+)?jarvis\b/gi, /\bget your shit together\b/gi, /\bg\s?y\s?s\s?t\b/gi]) {
        cleaned = cleaned.replace(pattern, '').trim()
      }
      if (!cleaned) return

      wakeWordDetectedRef.current = false
      console.log('[VOICE] Wake word detected, sending:', cleaned)
      onSendDirectRef.current(cleaned, true)
      return
    }

    // PTT mode: send everything
    console.log('[VOICE] Sending to AI:', transcript)
    onSendDirectRef.current(transcript, true)
  }, [])

  const cleanupAudio = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (contextRef.current) {
      contextRef.current.close().catch(() => {})
      contextRef.current = null
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
      recorderRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
  }, [])

  // ─── Deepgram: finish and send ───
  const finishAndSendDeepgram = useCallback(() => {
    let text = accumulatedRef.current.trim()
    const interim = interimRef.current.trim()
    if (interim && !text.endsWith(interim)) {
      text = (text + ' ' + interim).trim()
    }
    accumulatedRef.current = ''
    interimRef.current = ''
    stoppingRef.current = false
    setRecording(false)
    window.electronAPI.voiceOverlayHide()
    console.log('[VOICE] Final text to send:', text)
    if (text) handleFinalResult(text)
  }, [handleFinalResult])

  // ─── Gemini: finish recording, transcribe, send ───
  const finishAndSendGemini = useCallback(async (audioBlob: Blob) => {
    stoppingRef.current = false
    setRecording(false)
    window.electronAPI.voiceOverlayUpdate('Transcribing...')

    try {
      const arrayBuffer = await audioBlob.arrayBuffer()
      const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)))
      const mimeType = audioBlob.type || 'audio/webm'

      console.log('[VOICE] Sending to Gemini STT, size:', base64.length, 'mime:', mimeType)
      const transcript = await window.electronAPI.geminiTranscribeAudio(base64, mimeType)

      window.electronAPI.voiceOverlayHide()
      console.log('[VOICE] Gemini transcript:', transcript)
      if (transcript) handleFinalResult(transcript)
    } catch (err) {
      console.error('[VOICE] Gemini transcription failed:', err)
      window.electronAPI.voiceOverlayHide()
      window.electronAPI.showNotification('Voice', 'Gemini transcription failed')
    }
  }, [handleFinalResult])

  // ─── Stop recording (provider-agnostic) ───
  const stopRecording = useCallback(() => {
    if (stoppingRef.current) return
    stoppingRef.current = true
    console.log('[VOICE] Stopping recording...')

    const provider = settingsRef.current.voiceProvider || 'deepgram'

    if (provider === 'gemini') {
      // Stop MediaRecorder — onstop handler will call finishAndSendGemini
      cleanupAudio()
      // The recorder's onstop event handles sending
    } else {
      // Deepgram flow
      cleanupAudio()
      const ws = wsRef.current
      if (ws && ws.readyState === WebSocket.OPEN) {
        window.electronAPI.voiceOverlayUpdate('Processing...')
        try { ws.send(JSON.stringify({ type: 'CloseStream' })) } catch { /* ignore */ }

        const timeout = setTimeout(() => {
          console.log('[VOICE] Timeout waiting for Deepgram final results')
          if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
          finishAndSendDeepgram()
        }, 2000)

        const origOnMessage = ws.onmessage
        ws.onmessage = (event) => {
          if (origOnMessage) origOnMessage.call(ws, event)
        }
        ws.onclose = () => {
          clearTimeout(timeout)
          wsRef.current = null
          finishAndSendDeepgram()
        }
      } else {
        if (wsRef.current) { wsRef.current.close(); wsRef.current = null }
        finishAndSendDeepgram()
      }
    }
  }, [cleanupAudio, finishAndSendDeepgram])

  // ─── Start recording (provider-agnostic) ───
  const startRecording = useCallback(async () => {
    if (wsRef.current || recorderRef.current || stoppingRef.current) return
    console.log('[VOICE] Starting recording...')

    const freshSettings = await window.electronAPI.getVoiceSettings()
    if (!freshSettings.voiceProvider) freshSettings.voiceProvider = 'deepgram'
    setVoiceSettings(freshSettings)
    settingsRef.current = freshSettings

    const provider = freshSettings.voiceProvider

    // Validate provider requirements
    if (provider === 'deepgram' && !freshSettings.deepgramKey) {
      window.electronAPI.showNotification('Voice', 'No Deepgram API key. Add one in Settings → Voice, or switch to Gemini provider.')
      return
    }
    if (provider === 'gemini') {
      const geminiKeys = await window.electronAPI.getGeminiKeys()
      if (!geminiKeys || geminiKeys.length === 0) {
        window.electronAPI.showNotification('Voice', 'No Gemini API key. Add one in Settings → AI.')
        return
      }
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: freshSettings.inputDeviceId
          ? { deviceId: { exact: freshSettings.inputDeviceId } }
          : true
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream
      console.log('[VOICE] Mic acquired, provider:', provider)

      setRecording(true)
      window.electronAPI.voiceOverlayShow()

      if (provider === 'gemini') {
        // ─── Gemini: record locally, transcribe on stop ───
        window.electronAPI.voiceOverlayUpdate(
          freshSettings.mode === 'open-mic' ? 'Open mic -- say "Gyst" to activate...' : 'Recording...'
        )

        chunksRef.current = []
        const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' })
        recorderRef.current = recorder

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data)
        }

        recorder.onstop = () => {
          recorderRef.current = null
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
          chunksRef.current = []
          // Stop mic tracks
          if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop())
            streamRef.current = null
          }
          if (blob.size > 0) {
            finishAndSendGemini(blob)
          } else {
            stoppingRef.current = false
            setRecording(false)
            window.electronAPI.voiceOverlayHide()
          }
        }

        recorder.start(250) // collect in 250ms chunks
      } else {
        // ─── Deepgram: stream via WebSocket ───
        window.electronAPI.voiceOverlayUpdate(
          freshSettings.mode === 'open-mic' ? 'Open mic -- say "Gyst" to activate...' : 'Connecting...'
        )

        const ws = new WebSocket(
          `wss://api.deepgram.com/v1/listen?encoding=linear16&sample_rate=16000&channels=1&interim_results=true&punctuate=true&smart_format=true`,
          ['token', freshSettings.deepgramKey]
        )
        wsRef.current = ws

        accumulatedRef.current = ''
        interimRef.current = ''

        ws.onopen = () => {
          console.log('[VOICE] Deepgram connected')
          window.electronAPI.voiceOverlayUpdate('Listening...')

          const audioCtx = new AudioContext({ sampleRate: 16000 })
          contextRef.current = audioCtx
          const source = audioCtx.createMediaStreamSource(stream)
          const processor = audioCtx.createScriptProcessor(4096, 1, 1)
          processorRef.current = processor

          processor.onaudioprocess = (e) => {
            if (ws.readyState !== WebSocket.OPEN) return
            const float32 = e.inputBuffer.getChannelData(0)
            const int16 = new Int16Array(float32.length)
            for (let i = 0; i < float32.length; i++) {
              const s = Math.max(-1, Math.min(1, float32[i]))
              int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
            }
            ws.send(int16.buffer)
          }

          source.connect(processor)
          processor.connect(audioCtx.destination)
        }

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data)
            console.log('[VOICE] DG msg:', msg.type, msg.is_final, msg.channel?.alternatives?.[0]?.transcript)

            if (msg.type === 'Results' && msg.channel?.alternatives?.[0]) {
              const text = msg.channel.alternatives[0].transcript || ''

              if (msg.is_final && text) {
                accumulatedRef.current += (accumulatedRef.current ? ' ' : '') + text
                interimRef.current = ''
              } else if (!msg.is_final) {
                interimRef.current = text
              }

              const display = (accumulatedRef.current + (interimRef.current ? ' ' + interimRef.current : '')).trim()
              window.electronAPI.voiceOverlayUpdate(display || 'Listening...')
            }
          } catch { /* ignore */ }
        }

        ws.onerror = (ev) => {
          console.error('[VOICE] Deepgram WebSocket error:', ev)
          wsRef.current = null
          cleanupAudio()
          stoppingRef.current = false
          setRecording(false)
          window.electronAPI.voiceOverlayHide()
          window.electronAPI.showNotification('Voice', 'Deepgram connection failed. Check your API key.')
        }

        ws.onclose = () => {
          console.log('[VOICE] Deepgram WebSocket closed')
          if (wsRef.current && !stoppingRef.current) {
            wsRef.current = null
            cleanupAudio()
            setRecording(false)
            window.electronAPI.voiceOverlayHide()
          }
        }
      }
    } catch (err) {
      console.error('[VOICE] Mic error:', err)
      window.electronAPI.showNotification('Voice', 'Could not access microphone')
      setRecording(false)
      window.electronAPI.voiceOverlayHide()
    }
  }, [cleanupAudio, finishAndSendGemini])

  const startRef = useRef(startRecording)
  startRef.current = startRecording
  const stopRef = useRef(stopRecording)
  stopRef.current = stopRecording

  // Hotkey: open-mic toggles on/off, PTT holds to record
  useEffect(() => {
    window.electronAPI.onVoiceHotkey(() => {
      const settings = settingsRef.current

      if (settings.mode === 'open-mic') {
        // Toggle mode for open mic
        if (isHeldRef.current) {
          isHeldRef.current = false
          console.log('[VOICE] Open-mic: toggling OFF')
          stopRef.current()
        } else {
          isHeldRef.current = true
          console.log('[VOICE] Open-mic: toggling ON')
          startRef.current()
        }
        return
      }

      // Push-to-talk mode: hold to record
      if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current)

      if (!isHeldRef.current) {
        isHeldRef.current = true
        console.log('[VOICE] Hotkey DOWN')
        startRef.current()
      }

      releaseTimerRef.current = setTimeout(() => {
        isHeldRef.current = false
        releaseTimerRef.current = null
        console.log('[VOICE] Hotkey UP (release detected)')
        stopRef.current()
      }, 400)
    })
  }, [])

  return (
    <>
      {recording && createPortal(
        <div style={{
          position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9998,
          borderRadius: 10,
          border: '2px solid rgba(255,255,255,0.5)',
          animation: 'border-glow 2s ease-in-out infinite',
          boxShadow: 'inset 0 0 30px rgba(255,255,255,0.08)',
        }} />,
        document.getElementById('root') || document.body
      )}

      <style>{`
        @keyframes border-glow {
          0%, 100% { border-color: rgba(255,255,255,0.15); box-shadow: inset 0 0 20px rgba(255,255,255,0.03) }
          50% { border-color: rgba(255,255,255,0.55); box-shadow: inset 0 0 40px rgba(255,255,255,0.1) }
        }
      `}</style>
    </>
  )
}
