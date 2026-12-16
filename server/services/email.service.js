import { transporter } from '../configs/mailer.js';

export const sendWelcomeEmail = async ({ email, name }) => {

    const info = await transporter.sendMail({
        from: `"Octane" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Welcome to Octane!',

        html: `
            <div style="font-family: Arial;">
                <h2>Welcome, ${name}!</h2>
                <p>Thank you for registering with us.</p>
                <p>We're glad to have you onboard.</p>
            </div>
        `
    });

    console.log('Email sent:', info.messageId);

    return info;
};