* { box-sizing: border-box; }
body { margin: 0; background: #f6f8f4; color: #163300; font: 1rem/1.5 system-ui, sans-serif; }
main { max-width: 46rem; padding: 1rem; margin: auto; }
header, li, section > fieldset > form { display: flex; align-items: center; flex-wrap: wrap; gap: .75rem; }
header { justify-content: space-between; min-height: 4rem; }
section { background: white; border: 1px solid #d6dfd2; border-radius: 12px; padding: clamp(1rem, 4vw, 2rem); }
.account { max-width: 26rem; margin: 5vh auto; }
h1 { margin: 0 0 1.25rem; font-size: 1.75rem; }
fieldset, ul { margin: 0; padding: 0; min-width: 0; border: 0; }
.account fieldset { display: grid; gap: 1rem; margin-bottom: 1rem; }
button, input { font: inherit; color: inherit; background: white; border: 1px solid #809179; padding: .6rem .9rem; border-radius: 8px; }
button { cursor: pointer; }
button:hover:enabled { background: #e2f6d5; }
.primary { background: #9fe870; border-color: #79bf4a; }
:disabled { opacity: .65; cursor: default; }
:focus-visible { outline: 3px solid #275e0f; outline-offset: 3px; }
label { flex: 1 1 12rem; overflow-wrap: anywhere; min-width: 0; }
input:not([type=checkbox]) { display: block; margin-top: .25rem; width: 100%; }
input[type=checkbox] { margin-right: .75rem; accent-color: #275e0f; width: 1.1rem; height: 1.1rem; }
form { align-items: end; }
li { padding: 1rem 0; border-top: 1px solid #d6dfd2; }
ul { margin-top: 1.5rem; }
[role=alert] { color: #92252b; }
