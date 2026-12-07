
document.addEventListener('DOMContentLoaded', () => {

    document.getElementById('otherPage').addEventListener('click', () => {
        window.location.href = '/signup.html'
    });
    document.getElementById('backHome').addEventListener('click', () => {
        window.location.href = '/index.html'
    });
    let username;
    let password;

    async function signIn(email, password) {
    const { data, error } = await window.supabaseClient.auth.signInWithPassword({
        email: email,
        password: password,
    })

    async function resend(email) {
        const { data, error } = await window.supabaseClient.auth.resend({
            type: 'signup',
            email: email,
        });
        return { data, error };
    }
    console.log(data); 
    let resendEmail = document.createElement('button');
    resendEmail.classList.add('hidden');
    resendEmail.id = 'resendEmail';
    resendEmail.textContent = 'Resend Email';
    document.querySelector('#logsignButtonRow').appendChild(resendEmail);
    resendEmail.addEventListener('click', async() => {
        username = document.getElementById('emailInput').value;
        let { data, error } = await resend(username);
        if (error) {
            console.error(error);
            document.getElementById('feedbackBox').textContent = 'Error sending confirmation email. Please check your email address and try again.'
        } else {
            document.getElementById('feedbackBox').textContent = 'Confirmation email sent. Please check your email.'
        }
    });
    if(error) {
        console.log(error);
        console.log(error.code);
        if (error.code === 'email_not_confirmed') {
            document.getElementById('feedbackBox').textContent = 'Email has not been confirmed. Please, confirm email to log in.'
            document.getElementById('resendEmail').classList.remove('hidden');
        } else if (error.code === 'email_rate_limit_exceeded') {
            document.getElementById('feedbackBox').textContent = 'Too many requests from this device in a short time. Try again later.'
        } else {
            document.getElementById('feedbackBox').textContent = 'Unable to log in. Please check your email and password and try again.'
        }
    } else if (data.session) {
        window.location.href = '/productslanding.html';
        alert('You can now add items to your basket!');
    } else {
        document.getElementById('feedbackBox').textContent = 'Could not start a session. Please try again.'
    }
    /* if(data.session == null) {
        document.getElementById('feedbackBox').textContent = 'i h8 my life but nevertheless you already signed up before so go login'
        setTimeout(() => {
            window.location.href = '/signup.html';
        }, 2000)
        
    } */
    }; 

    document.getElementById('submitDetails').addEventListener('click', () => {
        username = document.getElementById('emailInput').value;
        password = document.getElementById('passwordInput').value;
        signIn(username, password);
    });

    document.getElementById('showPassword').addEventListener('click', () => {
        const passwordInput = document.getElementById('passwordInput');
        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            document.getElementById('showPassword').textContent = 'Hide Password';
        } else {
            passwordInput.type = 'password';
            document.getElementById('showPassword').textContent = 'Show Password';
        }
    });

    document.getElementById('forgotPassword').addEventListener('click', () => {
        window.location.href = '/forgotpassword.html';
    });

    
    
});