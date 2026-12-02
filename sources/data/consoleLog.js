import * as THREE from 'three/webgpu'

const text = `
██╗   ██╗██╗     ██╗ █████╗ ██╗   ██╗    ██████╗ ███████╗██████╗ ██████╗ ██╗   ██╗
██║   ██║██║     ██║██╔══██╗╚██╗ ██╔╝    ██╔══██╗██╔════╝██╔══██╗██╔══██╗╚██╗ ██╔╝
██║   ██║██║     ██║███████║ ╚████╔╝     ██████╔╝█████╗  ██║  ██║██║  ██║ ╚████╔╝ 
╚██╗ ██╔╝██║██   ██║██╔══██║  ╚██╔╝      ██╔══██╗██╔══╝  ██║  ██║██║  ██║  ╚██╔╝  
 ╚████╔╝ ██║╚█████╔╝██║  ██║   ██║       ██║  ██║███████╗██████╔╝██████╔╝   ██║   
  ╚═══╝  ╚═╝ ╚════╝ ╚═╝  ╚═╝   ╚═╝       ╚═╝  ╚═╝╚══════╝╚═════╝ ╚═════╝    ╚═╝   

╔═ Vijay Vardhan Reddy Yammanuru ════════╗
║ Data Science · AI/ML Systems · Full-Stack Engineering (NIIT University)
║ Drive through the world to explore flagship ML, F1 AI telemetry, BI & MERN builds.
╚════════════════════════════════════════╝

╔═ Connect ══════════════════════════════╗
║ GitHub   ⇒ https://github.com/Vijayreddy080206
║ LinkedIn ⇒ https://www.linkedin.com/in/vijay-vardhan-reddy-yammanuru-09472837b
║ Email    ⇒ vijayvardhanreddy.yammanuru23@st.niituniversity.in
║ Portfolio⇒ https://github.com/Vijayreddy080206/game-portfolio
╚════════════════════════════════════════╝

╔═ Engine & Attribution ═════════════════╗
║ Rendered in Three.js r${THREE.REVISION} (WebGPU / TSL) + Rapier3D Physics + Howler.js
║ Press [M] for World Map, or click [2D CV] in the top bar for quick recruiter view.
╚════════════════════════════════════════╝
`
let finalText = ''
let finalStyles = []
const stylesSet = {
    letter: 'color: #ffffff; font: 400 1em monospace;',
    pipe: 'color: #D40000; font: 400 1em monospace;',
}
let currentStyle = null
for(let i = 0; i < text.length; i++)
{
    const char = text[i]

    const style = char.match(/[╔║═╗╚╝]/) ? 'pipe' : 'letter'
    if(style !== currentStyle)
    {
        currentStyle = style
        finalText += '%c'

        finalStyles.push(stylesSet[currentStyle])
    }
    finalText += char
}

export default [finalText, ...finalStyles]
