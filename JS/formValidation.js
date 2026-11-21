
const form = document.querySelector(".signup-form");

if (form) {

    const fields = form.querySelectorAll(
        "input[required], select[required], textarea[required]"
    );

    // Afficher une erreur
    function showError(field, message) {

        removeError(field);

        field.classList.add("invalid");

        const error = document.createElement("p");
        error.className = "error-message";

        const icon = document.createElement("i");
        icon.className = "fa-solid fa-circle-exclamation";

        const text = document.createElement("span");
        text.textContent = message;

        error.append(icon, text);

        field.parentElement.appendChild(error);
    }


    // Supprimer une erreur
    function removeError(field) {

        field.classList.remove("invalid");

        const error = field.parentElement.querySelector(
            ".error-message"
        );

        if (error) {
            error.remove();
        }
    }


    // Vérifier un champ
    function validateField(field) {

        if (field.validity.valueMissing) {
            showError(field, "Ce champ est obligatoire.");
            return false;
        }

        if (field.validity.typeMismatch) {
            showError(field, "Veuillez saisir une adresse e-mail valide.");
            return false;
        }

        if (field.validity.tooShort) {
            showError(field, "Votre saisie est trop courte.");
            return false;
        }

        if (field.validity.patternMismatch) {
            showError(field, "Le format renseigné est incorrect.");
            return false;
        }

        removeError(field);
        return true;
    }


    // Validation pendant la saisie
    fields.forEach(field => {

        field.addEventListener("input", () => {
            validateField(field);
        });

        field.addEventListener("change", () => {
            validateField(field);
        });

    });


    // Validation lors de l'envoi
    form.addEventListener("submit", event => {

        let isValid = true;

        fields.forEach(field => {

            if (!validateField(field)) {
                isValid = false;
            }

        });

        if (!isValid) {
            event.preventDefault();
        }

    });

}
