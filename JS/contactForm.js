document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("contact-form");
    if (!form) return;

    const fields = form.querySelectorAll("input[required], select[required], textarea[required]");

    fields.forEach((field) => {
        field.addEventListener("invalid", (e) => {
            e.preventDefault();
            field.classList.add("field-error");
        });

        field.addEventListener("input", () => {
            field.classList.remove("field-error");
        });
    });

    form.addEventListener("submit", (e) => {
        let hasError = false;

        fields.forEach((field) => {
            if (!field.value) {
                field.classList.add("field-error");
                hasError = true;
            }
        });

        if (hasError) {
            e.preventDefault();
            const status = document.getElementById("form-status");
            if (status) {
                status.textContent = "Merci de remplir tous les champs obligatoires.";
                status.className = "form-status error";
            }
        }
    });
});