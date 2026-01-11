// Prüft, ob das Spring Boot Backend unter /api/status erreichbar ist

// Exportiert eine asynchrone Funktion, die true zurückgibt, wenn das Backend antwortet, andernfalls false
export const isBackendOnline = async () => {
  try {
      // Sende eine GET-Anfrage an den Status-Endpunkt des Backends
      const response = await fetch("http://localhost:8080/api/status");
      // Wenn der HTTP-Status 200-299 ist, gilt das Backend als online
      return response.ok;
  } catch {
      // Wenn ein Fehler auftritt (z.B. keine Verbindung), gilt das Backend als offline
      return false;
  }
};