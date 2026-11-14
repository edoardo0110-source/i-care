/* Configurazione invio email (EmailJS — https://www.emailjs.com).
   Il destinatario NON è qui: è fissato nel modello (template) su EmailJS = info@associazioneicare.com,
   quindi dal browser nessuno può spedire a indirizzi diversi.
   I tre valori seguenti sono pubblici per natura: servono a identificare il tuo account. */
window.EMAIL_CONFIG = {
  publicKey:  'INSERISCI-PUBLIC-KEY',   // EmailJS → Account → API Keys
  serviceId:  'INSERISCI-SERVICE-ID',   // EmailJS → Email Services (il tuo server SMTP)
  templateId: 'INSERISCI-TEMPLATE-ID',  // EmailJS → Email Templates
  supportEmail: 'info@associazioneicare.com'   // mostrato al visitatore solo in caso di errore
};
