import "./App.css";

function App() {
  return (
    <main className="placeholder">
      <h1>Adogtame</h1>
      <p>Adopción responsable de perros en Quito.</p>
      <p className="stage">Ambiente: {import.meta.env.VITE_STAGE ?? "local"}</p>
    </main>
  );
}

export default App;
