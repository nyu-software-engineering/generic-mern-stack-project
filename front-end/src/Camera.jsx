import { Scanner } from '@yudiel/react-qr-scanner';

const Camera = props => {

    const handleScan = qrcode => {
        const parsed = new URL(qrcode?.[0]?.rawValue)
        window.open(parsed)
        props.submitForm()
    }

    return (
        <Scanner
            onScan={qrcode => {
                handleScan(qrcode)
                console.log('QRCode:', qrcode?.[0]?.rawValue)
            }}
        />
    )
}

export default Camera