
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

menuToggle.addEventListener("click", function () {
    navLinks.classList.toggle("open");
});

navLinks.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
        navLinks.classList.remove("open");
    });
});

const orderForm = document.getElementById("orderForm");

orderForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const name = document.getElementById("customerName").value;
    const service = document.getElementById("service").value;
    const packageName = document.getElementById("package").value;
    const message = document.getElementById("formMessage");

    message.textContent = "Thank you, " + name +
        "! Your " + service + " request for " + packageName +
        " has been prepared. This is a demo request; no order has been sent.";

    orderForm.reset();
});
