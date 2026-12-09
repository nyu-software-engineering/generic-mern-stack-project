import { Scanner } from '@yudiel/react-qr-scanner'

const Camera = (props) => {
    const handleScan = (qrcode) => {
        const parsed = new URL(qrcode?.[0]?.rawValue)
        window.open(parsed)
        props.submitForm()
    }

    return (
        <div className="qrCodeCam">
            <Scanner
                onScan={(qrcode) => {
                    handleScan(qrcode)
                }}
            />
        </div>
    )
}

export default Camera
