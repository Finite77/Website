document.addEventListener("DOMContentLoaded", function() {
    document.getElementById('backHome').addEventListener('click', () => {
        window.location.href = '/index.html'
    });
    document.getElementById('backToLogin').addEventListener('click', () => {
        window.location.href = '/login.html'
    });

    async function resetPassword(email) {
            const { data, error } = await window.supabaseClient.auth.resetPasswordForEmail(email, {
                redirectTo: 'https://amethyst-01.github.io/Website/store/resetpassword.html',
            });
            if (error) {
                console.log(error);
                document.getElementById('feedbackBox').textContent = 'Error sending password reset email. Please try again later.';
            } else {
                document.getElementById('feedbackBox').textContent = 'Password reset email sent. Please check your inbox.';
            }
        }

    document.getElementById('submitDetails').addEventListener('click', () => {
        const username = document.getElementById('emailInput').value;
            if (username) {
                resetPassword(username);
            } else {
                document.getElementById('feedbackBox').textContent = 'Please enter your email address to reset your password.';
            }
    })
});