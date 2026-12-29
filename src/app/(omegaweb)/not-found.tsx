import ErrorFrame from '@/components/ErrorFrame/ErrorFrame'

export default function Error404() {
    return (
        <ErrorFrame title="Side ikke funnet" logoWidth={60}>
            <h3>404 - Side ikke funnet</h3>
        </ErrorFrame>
    )
}
