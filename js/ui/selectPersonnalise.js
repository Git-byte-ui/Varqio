
document.querySelectorAll(".custom-select").forEach(select => {
    const trigger = select.querySelector(".select-trigger");
    const options = select.querySelector(".select-options");
    const input = select.querySelector('input[type="hidden"]');
    const selectedOption = select.querySelector(".selected-option");

    if (!trigger || !options || !input || !selectedOption) return;

    trigger.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();

        const wasOpen = select.classList.contains("open");

        document.querySelectorAll(".custom-select.open").forEach(other => {
            other.classList.remove("open");
            other.querySelector(".select-trigger")?.setAttribute("aria-expanded", "false");
        });

        if (!wasOpen) {
            select.classList.add("open");
            trigger.setAttribute("aria-expanded", "true");
        }
    });

    options.querySelectorAll("button[data-value]").forEach(option => {
        option.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            input.value = option.dataset.value;
            selectedOption.textContent = option.textContent.trim();
            selectedOption.style.color = "#14170F";

            select.classList.remove("open");
            trigger.setAttribute("aria-expanded", "false");

            input.dispatchEvent(new Event("change", { bubbles: true }));
        });
    });
});

document.addEventListener("click", event => {
    document.querySelectorAll(".custom-select.open").forEach(select => {
        if (!select.contains(event.target)) {
            select.classList.remove("open");
            select.querySelector(".select-trigger")?.setAttribute("aria-expanded", "false");
        }
    });
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        document.querySelectorAll(".custom-select.open").forEach(select => {
            select.classList.remove("open");
            select.querySelector(".select-trigger")?.setAttribute("aria-expanded", "false");
        });
    }
});
