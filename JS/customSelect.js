
document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".custom-select").forEach(select => {
        const trigger = select.querySelector(".select-trigger");
        const options = select.querySelector(".select-options");
        const value = select.querySelector(".select-value");
        const hiddenInput = select.querySelector("input[type='hidden']");

        if (!trigger || !options || !value || !hiddenInput) {
            return;
        }

        trigger.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            const isOpen = select.classList.contains("open");

            document.querySelectorAll(".custom-select").forEach(other => {
                other.classList.remove("open");
                other.querySelector(".select-trigger").setAttribute("aria-expanded", "false");
            });

            if (!isOpen) {
                select.classList.add("open");
                trigger.setAttribute("aria-expanded", "true");
            }
        });

        options.querySelectorAll("button[role='option']").forEach(option => {
            option.addEventListener("click", event => {
                event.preventDefault();
                event.stopPropagation();

                value.textContent = option.textContent.trim();
                hiddenInput.value = option.dataset.value;

                options.querySelectorAll("button[role='option']").forEach(item => {
                    item.classList.remove("selected");
                });

                option.classList.add("selected");

                select.classList.remove("open");
                trigger.setAttribute("aria-expanded", "false");
            });
        });
    });

    document.addEventListener("click", () => {
        document.querySelectorAll(".custom-select").forEach(select => {
            select.classList.remove("open");
            select.querySelector(".select-trigger").setAttribute("aria-expanded", "false");
        });
    });
});
