const toggleButton = document.getElementById('toggle');
const status = document.getElementById('status');
const note = document.getElementById('note');
const detail = document.getElementById('detail');
const cents = document.getElementById('cents');
const needle = document.getElementById('needle');
const meter = document.getElementById('meter');

let audio = null;
let noteClearTimer = null;

const API_URL = "http://127.0.0.1:8000/pitch";
const NOTE_HOLD_MS = 850;
const CENTS_RANGE = 50;

function clearPitchDisplay() {
    note.textContent = '–';
    detail.textContent = '';
    cents.textContent = '';
    needle.style.left = '50%';
}


toggleButton.addEventListener('click', async () => {
    toggleButton.disabled = true;
    try{
        if (audio) stopListening();
        else await startListening();
    } catch (error) {
        console.error(error);
        status.textContent = 'Error: ' + error.message;
    } finally {
        toggleButton.disabled = false;
    }
});

const stopListening = () => {
    if (!audio) return;
    audio.processor.onaudioprocess = null;
    audio.processor.disconnect();
    audio.stream.getTracks().forEach(track => track.stop());
    audio.audioContext.close();
    audio = null;
    clearTimeout(noteClearTimer);
    clearPitchDisplay();
    status.textContent = 'Mic is off';
    toggleButton.textContent = 'Start listening';
    toggleButton.setAttribute('aria-pressed', 'false');
}

async function startListening() {
    const stream = await navigator.mediaDevices.getUserMedia({
        audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}
    })
    const audioContext = new AudioContext();
    await audioContext.resume();
    const source = audioContext.createMediaStreamSource(stream)
    const processor = audioContext.createScriptProcessor(4096, 1, 1)
    const mute = audioContext.createGain();
    let requestInFlight = false;
    mute.gain.value = 0;
    // source.connect(mute);
    // mute.connect(processor);
    // processor.connect(audioContext.destination);
    processor.onaudioprocess = (event) => {
        const inputData = event.inputBuffer.getChannelData(0);
        // const outputData = event.outputBuffer.getChannelData(0);
        // let peak = 0;

        // for (let i = 0; i < inputData.length; i++) {
        //     if (Math.abs(inputData[i]) > peak) {
        //         peak = Math.abs(inputData[i]);
        //     }
        // }

        // console.log(peak);
        // console.log("Sample rate: " + audioContext.sampleRate);
        // console.log("Frequency: " + audioContext.sampleRate / inputData.length);
        
        if (requestInFlight) return;
        requestInFlight = true;

        fetch(API_URL, {
            method: "POST",
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                buf: Array.from(inputData),
                sample_rate: audioContext.sampleRate,
            })
        })
        .then(response => {
            if (!response.ok) throw new Error(`Server returned ${response.status}`);
            return response.json();
        })
        .then(result => {
            // console.log(result)
            if (!audio) return;

            if (result.note === null || !result.name) {
                clearTimeout(noteClearTimer);
                noteClearTimer = setTimeout(clearPitchDisplay, NOTE_HOLD_MS);
                return;
            }

            clearTimeout(noteClearTimer);
            note.textContent = `${result.name}${result.octave}`;
            detail.textContent = `${result.frequency.toFixed(1)} Hz`;
            cents.textContent = `${result.cents >= 0 ? '+' : ''}${result.cents.toFixed(1)} cents`;

            const position = Math.max(0, Math.min(100,
                50 + (result.cents / CENTS_RANGE) * 50
            ));
            needle.style.left = `${position}%`;
        })
        .catch(error => console.error("Pitch request failed:", error))
        .finally(() => {
            requestInFlight = false;
        });
        
    }
    source.connect(processor);
    processor.connect(mute);
    mute.connect(audioContext.destination);

    
    audio = { audioContext, stream, processor }
    status.textContent = 'Mic is on';
    toggleButton.textContent = 'Stop listening';
    toggleButton.setAttribute('aria-pressed', 'true');
}

