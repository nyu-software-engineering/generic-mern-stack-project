import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import MapPreview from './map-editor/MapPreview'
import MapImage from './map-editor/MapImage'
import { IMAGE_STYLES } from './map-editor/editorData'
import { useEditor } from './map-editor/editorContext'
import { askCountries } from './map-editor/mapCatalog'
import { buildCountryPreview } from './map-editor/countryPreview'
import countries from './map-editor/countries-110m.json'
import './AiChat.css'

const suggestions = [
    'Which countries drive on the left?',
    'Which countries are landlocked?',
    'Which countries are in South America?',
]

async function generatePreview(question, signal) {
    const answer = await askCountries(question, signal)
    return buildCountryPreview(answer, countries.features)
}

function AiChat(){
    const navigate=useNavigate()
    const location=useLocation()
    const { map, updateMap } = useEditor()
    const firstMessage=location.state?.message?.trim()
    const [message, setMessage]=useState("")
    const [chat, setChat]=useState(firstMessage
        ? [{ from: "You", text: firstMessage }]
        : [{ from: "AI", text: "Ask a question about countries to preview a map." }]
    )
    const [preview, setPreview]=useState(null)
    const [pending, setPending]=useState(Boolean(firstMessage))
    const [error, setError]=useState('')
    const [applied, setApplied]=useState(false)
    const request=useRef(null)

    useEffect(() => {
        const controller = new AbortController()
        request.current = controller
        // Defer the first request so React's development remount can cancel it.
        if (firstMessage) Promise.resolve().then(async () => {
            if (controller.signal.aborted) return
            try {
                const result = await generatePreview(firstMessage, controller.signal)
                if (controller.signal.aborted) return
                setPreview(result)
                setChat((current) => [...current, { from: "AI", text: result.description }])
            } catch (err) {
                if (!controller.signal.aborted) setError(err.message)
            } finally {
                if (!controller.signal.aborted) setPending(false)
            }
        })
        return () => {
            controller.abort()
            request.current?.abort()
        }
    }, [firstMessage])

    async function sendMessage(event){
        event.preventDefault()
        const text=message.trim()
        if (!text || pending) return
        setMessage("")
        setError('')
        setPreview(null)
        setApplied(false)
        setPending(true)
        setChat((current) => [...current, { from: "You", text }])
        const controller = new AbortController()
        request.current = controller
        try {
            const result = await generatePreview(text, controller.signal)
            if (controller.signal.aborted) return
            setPreview(result)
            setChat((current) => [...current, { from: "AI", text: result.description }])
        } catch (err) {
            if (!controller.signal.aborted) {
                setError(err.message)
                setMessage((current) => current || text)
            }
        } finally {
            if (!controller.signal.aborted) setPending(false)
        }
    }

    const canApply = !map.asset && map.id !== 'demo-world'

    function applyPreview() {
        if (!canApply || !preview?.selectedCountries.length || pending) return
        updateMap({ selectedCountries: preview.selectedCountries })
        setApplied(true)
    }

    return(
        <div className="ai-chat">
            <header>
                <img className="logo" src="https://cdn-icons-png.flaticon.com/512/4746/4746231.png" alt="MapMaker Logo" onClick={()=>navigate("/home")} />
                <button onClick={()=>navigate("/menu", { state: { backgroundLocation: location } })}>Menu</button>
            </header>

            <h1>{map.title}</h1>
            <button type="button" onClick={()=>navigate('/Map-Editor')}>Back to editor</button>
            <div className="chat-map">
                {preview ? <MapPreview styleId={map.styleId} selectedCountries={preview.selectedCountries} />
                    : map.asset ? <MapImage asset={map.asset} filter={IMAGE_STYLES.find((style) => style.id === map.imageStyle)?.filter} />
                    : <MapPreview styleId={map.styleId} selectedCountries={map.selectedCountries} />}
            </div>
            {preview && (
                <div className="chat-preview">
                    <p role="status">{preview.selectedCountries.length
                        ? preview.selectedCountries.length + ' countries highlighted in this preview.'
                        : 'No countries matched the available map boundaries. Your map has not changed.'}</p>
                    {!!preview.countryNames.length && (
                        <details>
                            <summary>Highlighted countries</summary>
                            <p>{preview.countryNames.join(', ')}</p>
                        </details>
                    )}
                    {canApply && !!preview.selectedCountries.length && (
                        <button type="button" disabled={applied || pending} onClick={applyPreview}>
                            {applied ? 'Applied to map' : 'Replace current country selection'}
                        </button>
                    )}
                    {!canApply && !!preview.selectedCountries.length && (
                        <p>Open a saved editable world map to apply these countries.</p>
                    )}
                </div>
            )}

            <div className="chat-messages">
                {chat.map((item, index)=>(
                    <div className={item.from==="You" ? "chat-row you" : "chat-row ai"} key={index}>
                        <span className="chat-name">{item.from}</span>
                        <p className="chat-bubble">{item.text}</p>
                    </div>
                ))}
                {pending && <p role="status">Generating map preview...</p>}
                {error && <p role="alert">{error}</p>}
            </div>

            <div className="chat-suggestions">
                {suggestions.map((suggestion)=>(
                    <button type="button" className="chat-suggestion" key={suggestion} onClick={()=>setMessage(suggestion)}>{suggestion}</button>
                ))}
            </div>

            <form className="chat-form" onSubmit={sendMessage}>
                <input aria-label="Country question" placeholder="Ask a country question" maxLength={140} value={message} onChange={(event)=>setMessage(event.target.value)} />
                <button type="submit" disabled={pending || !message.trim()}>Send</button>
            </form>
        </div>
    )
}
export default AiChat
