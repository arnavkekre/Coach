import './App.css';
import Navbar from "./components/Navbar.jsx";
import ResumeUpload from "./pages/ResumeUpload.jsx";
import Chat from './pages/Chat.jsx';
import Interview from "./pages/Interview.jsx";
import Home from './pages/Home.jsx';
import History from './pages/History.jsx';
import Feedback from './pages/Feedback.jsx';
import { AuthProvider } from "react-oidc-context";
import { cognitoAuthConfig } from "./services/cognitoAuth.js";
import { BrowserRouter, Route, Routes } from 'react-router-dom';

function App() {
  return (
    <AuthProvider {...cognitoAuthConfig}>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-[#060b14] text-slate-100 relative overflow-x-clip">
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,rgba(6,182,212,0.16),transparent)]"
          />
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/upload" element={<ResumeUpload />} />
              <Route path="/chat" element={<Chat />} />
              <Route path="/history" element={<History />} />
              <Route path="/interview" element={<Interview />} />
              <Route path="/feedback" element={<Feedback />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
