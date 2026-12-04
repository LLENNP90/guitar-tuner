const toggleButton = document.getElementById('toggle');
const status = document.getElementById('status');
const note = document.getElementById('note');
const detail = document.getElementById('detail');
const cents = document.getElementById('cents');
const needle = document.getElementById('needle');
const meter = document.getElementById('meter');

let audio = null;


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
    mute.gain.value = 0;
    // source.connect(mute);
    // mute.connect(processor);
    // processor.connect(audioContext.destination);
    processor.onaudioprocess = (event) => {
        const inputData = event.inputBuffer.getChannelData(0);
        const outputData = event.outputBuffer.getChannelData(0);
        let peak = 0;

        for (let i = 0; i < inputData.length; i++) {
            if (Math.abs(inputData[i]) > peak) {
                peak = Math.abs(inputData[i]);
            }
        }

        console.log(peak);
        console.log("Sample rate: " + audioContext.sampleRate);
        console.log("Frequency: " + audioContext.sampleRate / inputData.length);
        
    }
    source.connect(processor);
    processor.connect(mute);
    mute.connect(audioContext.destination);

    
    audio = { audioContext, stream, processor }
    status.textContent = 'Mic is on';
    toggleButton.textContent = 'Stop listening';
    toggleButton.setAttribute('aria-pressed', 'true');
}

