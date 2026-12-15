const nodemailer = require('nodemailer');

// Configuración del transporte SMTP
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    requireTLS: true,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
});

// Comprobar la conexión con el servidor SMTP
async function verificarConexionSMTP() {
    await transporter.verify();
    return true;
}

// Enviar un correo electrónico de prueba
async function enviarCorreoPrueba() {
    const info = await transporter.sendMail({
        from: process.env.MAIL_FROM,
        to: process.env.MAIL_TO,
        subject: 'PuntoDidot Editorial - Prueba de correo',
        text: 'El servicio de correo de PuntoDidot Editorial funciona correctamente.',
        html: `
            <div style="font-family: Arial, sans-serif;
                        max-width: 600px;
                        margin: auto;
                        border: 1px solid #dddddd;">

                <div style="background: #0f1b2d;
                            color: #c9a84c;
                            padding: 30px;
                            text-align: center;">
                    <h1>PuntoDidot Editorial</h1>
                    <p>Servicio de correo electrónico</p>
                </div>

                <div style="padding: 30px;
                            color: #263244;">
                    <h2>Correo de prueba</h2>

                    <p>El servicio de correo de PuntoDidot Editorial
                    funciona correctamente.</p>

                    <p>Este mensaje ha sido enviado
                    desde el entorno de pruebas.</p>
                </div>

                <div style="background: #f5f0e8;
                            padding: 20px;
                            text-align: center;
                            color: #263244;">
                    PuntoDidot Editorial · Notificación automática
                </div>
            </div>
        `
    });

    return {
        messageId: info.messageId,
        previewUrl: nodemailer.getTestMessageUrl(info)
    };
}

// Notificar la recepción de una nueva consulta
async function notificarNuevaConsulta(consultaId) {

    if (!Number.isSafeInteger(consultaId) || consultaId <= 0) {
        throw new Error('Identificador de consulta no válido.');
    }

    const fecha = new Date().toLocaleString('es-ES', {
        timeZone: 'Europe/Madrid',
        dateStyle: 'long',
        timeStyle: 'short'
    });

    const info = await transporter.sendMail({
        from: process.env.MAIL_FROM,
        to: process.env.MAIL_TO,

        subject: `PuntoDidot Editorial - Nueva consulta #${consultaId}`,

        text: `
Se ha recibido una nueva consulta en PuntoDidot Editorial.

Referencia: #${consultaId}
Fecha: ${fecha}
Estado inicial: Pendiente

Accede al panel de administración para consultar
los datos del remitente y leer el mensaje completo.

PuntoDidot Editorial - Notificación automática.
        `.trim(),

        html: `
            <div style="font-family: Arial, sans-serif;
                        max-width: 600px;
                        margin: auto;
                        border: 1px solid #dddddd;">

                <div style="background: #0f1b2d;
                            color: #c9a84c;
                            padding: 30px;
                            text-align: center;">

                    <h1>PuntoDidot Editorial</h1>
                    <p>Notificación de contacto</p>

                </div>

                <div style="padding: 30px;
                            color: #263244;">

                    <h2>Nueva consulta recibida</h2>

                    <p>Se ha recibido una nueva consulta
                    a través del formulario de contacto
                    de PuntoDidot Editorial.</p>

                    <div style="background: #f5f0e8;
                                padding: 20px;
                                margin: 25px 0;
                                border-left: 4px solid #c9a84c;">

                        <p>
                            <strong>Referencia:</strong>
                            #${consultaId}
                        </p>

                        <p>
                            <strong>Fecha de notificación:</strong>
                            ${fecha}
                        </p>

                        <p>
                            <strong>Estado inicial:</strong>

                            <span style="background: #fff4d6;
                                         color: #9a6b00;
                                         padding: 5px 10px;
                                         border-radius: 4px;">
                                Pendiente
                            </span>
                        </p>

                    </div>

                    <p>Accede al panel de administración
                    para consultar los datos del remitente
                    y leer el mensaje completo.</p>

                    <p style="font-size: 13px;
                              color: #596474;">
                        Por motivos de privacidad, esta
                        notificación no contiene datos
                        personales del visitante.
                    </p>

                </div>

                <div style="background: #f5f0e8;
                            padding: 20px;
                            text-align: center;
                            color: #263244;">

                    PuntoDidot Editorial · Notificación automática

                </div>

            </div>
        `
    });

    return {
        messageId: info.messageId,
        previewUrl: nodemailer.getTestMessageUrl(info)
    };
}

module.exports = {
    verificarConexionSMTP,
    enviarCorreoPrueba,
    notificarNuevaConsulta
};
