import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

export default function App() {
    return (
        <BrowserRouter>
            <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 flex items-center justify-center">
                <Routes>
                    <Route path="/" element={<div className="text-center p-8"><h1 className="text-2xl font-bold">Qurve Application</h1><p className="text-zinc-500">Router initialized.</p></div>} />
                </Routes>
            </div>
        </BrowserRouter>
    );
}
