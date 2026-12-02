import * as THREE from 'three/webgpu'
import { color, float, Fn, instancedArray, mix, normalWorld, positionGeometry, step, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { Inputs } from '../../Inputs/Inputs.js'
import { InteractivePoints } from '../../InteractivePoints.js'
import { Area } from './Area.js'
import gsap from 'gsap'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'

export class LandingArea extends Area
{
    constructor(model)
    {
        super(model)

        this.localTime = uniform(0)

        this.setLetters()
        this.setKiosk()
        this.setControls()
        this.setBonfire()
        this.setAchievement()
    }

    createLetterGeometry(char, height = 1.44, depth = 0.42, sampleUv = [ 0.7356, 0.5 ])
    {
        const s = height
        const toShape = (pts, holes = []) =>
        {
            const shape = new THREE.Shape()
            shape.moveTo(pts[0][0] * s, pts[0][1] * s)
            for(let i = 1; i < pts.length; i++)
                shape.lineTo(pts[i][0] * s, pts[i][1] * s)
            shape.closePath()

            for(const holePts of holes)
            {
                const hole = new THREE.Path()
                hole.moveTo(holePts[0][0] * s, holePts[0][1] * s)
                for(let i = 1; i < holePts.length; i++)
                    hole.lineTo(holePts[i][0] * s, holePts[i][1] * s)
                hole.closePath()
                shape.holes.push(hole)
            }
            return shape
        }

        const glyphs = {
            V: toShape([[0,1],[0.31,0],[0.55,0],[0.86,1],[0.64,1],[0.43,0.28],[0.22,1]]),
            I: toShape([[0,0],[0.26,0],[0.26,1],[0,1]]),
            J: toShape([[0.14,0],[0.58,0],[0.72,0.16],[0.72,1],[0.48,1],[0.48,0.24],[0.42,0.19],[0.28,0.19],[0.23,0.24],[0.23,0.35],[0,0.35],[0,0.16]]),
            A: toShape(
                [[0,0],[0.23,0],[0.28,0.20],[0.58,0.20],[0.63,0],[0.86,0],[0.56,1],[0.30,1]],
                [[[0.43,0.76],[0.53,0.38],[0.33,0.38]]]
            ),
            Y: toShape([[0.31,0],[0.53,0],[0.53,0.42],[0.84,1],[0.59,1],[0.42,0.62],[0.25,1],[0,1],[0.31,0.42]]),
            R: toShape(
                [[0,0],[0.23,0],[0.23,0.40],[0.37,0.40],[0.53,0],[0.76,0],[0.57,0.45],[0.70,0.54],[0.74,0.68],[0.74,0.84],[0.66,0.96],[0.52,1],[0,1]],
                [[[0.23,0.82],[0.48,0.82],[0.53,0.77],[0.53,0.63],[0.48,0.58],[0.23,0.58]]]
            ),
            E: toShape([[0,0],[0.58,0],[0.58,0.19],[0.21,0.19],[0.21,0.41],[0.50,0.41],[0.50,0.60],[0.21,0.60],[0.21,0.81],[0.58,0.81],[0.58,1],[0,1]]),
            D: toShape(
                [[0,0],[0.56,0],[0.74,0.10],[0.82,0.28],[0.82,0.72],[0.74,0.90],[0.56,1],[0,1]],
                [[[0.23,0.80],[0.51,0.80],[0.59,0.72],[0.59,0.28],[0.51,0.20],[0.23,0.20]]]
            ),
        }

        const shape = glyphs[char] || glyphs.I
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth: depth - 0.04,
            bevelEnabled: true,
            bevelThickness: 0.02,
            bevelSize: 0.02,
            bevelSegments: 1,
            curveSegments: 4
        })
        geometry.center()
        geometry.computeVertexNormals()

        // Match palette UV sample from the original GLB letter mesh
        const count = geometry.attributes.position.count
        const uvArray = new Float32Array(count * 2)
        for(let i = 0; i < count; i++)
        {
            uvArray[i * 2] = sampleUv[0]
            uvArray[i * 2 + 1] = sampleUv[1]
        }
        geometry.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2))
        geometry.computeBoundingBox()
        geometry.computeBoundingSphere()

        return geometry
    }

    setLetters()
    {
        const references = [...this.references.items.get('letters')].sort((a, b) => a.position.x - b.position.x)
        const targetLetters = ['V', 'I', 'J', 'A', 'Y', 'R', 'E', 'D', 'D', 'Y']

        let index = 0
        for(const reference of references)
        {
            const physical = reference.userData.object.physical
            physical.colliders[0].setActiveEvents(this.game.RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
            physical.colliders[0].setContactForceEventThreshold(5)
            physical.onCollision = (force, position) =>
            {
                this.game.audio.groups.get('hitBrick').playRandomNext(force, position)
            }

            const char = targetLetters[index]
            if(char)
            {
                reference.traverse((child) =>
                {
                    if(child.isMesh)
                    {
                        const origGeom = child.geometry
                        const origUvAttr = origGeom?.attributes?.uv
                        const sampleUv = origUvAttr && origUvAttr.count > 0
                            ? [ origUvAttr.getX(0), origUvAttr.getY(0) ]
                            : [ 0.7356, 0.5 ]

                        let height = 1.44
                        let depth = 0.44
                        if(origGeom)
                        {
                            if(!origGeom.boundingBox)
                                origGeom.computeBoundingBox()
                            const size = new THREE.Vector3()
                            origGeom.boundingBox.getSize(size)
                            if(size.y > 0.2) height = size.y
                            if(size.z > 0.1) depth = size.z
                            origGeom.dispose()
                        }

                        child.geometry = this.createLetterGeometry(char, height, depth, sampleUv)
                    }
                })
            }

            index++
        }
    }

    setKiosk()
    {
        // Interactive point
        const interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('kioskInteractivePoint')[0].position,
            'Map',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.inputs.interactiveButtons.clearItems()
                this.game.modals.open('map')
                // interactivePoint.hide()
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )

        // this.game.map.items.get('map').events.on('close', () =>
        // {
        //     interactivePoint.show()
        // })
    }

    setControls()
    {
        // Interactive point
        const interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('controlsInteractivePoint')[0].position,
            'Controls',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.inputs.interactiveButtons.clearItems()
                this.game.menu.open('controls')
                interactivePoint.hide()
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )

        // Menu instance
        const menuInstance = this.game.menu.items.get('controls')

        menuInstance.events.on('close', () =>
        {
            interactivePoint.show()
        })

        menuInstance.events.on('open', () =>
        {
            if(this.game.inputs.mode === Inputs.MODE_GAMEPAD)
                menuInstance.tabs.goTo('gamepad')
            else if(this.game.inputs.mode === Inputs.MODE_MOUSEKEYBOARD)
                menuInstance.tabs.goTo('mouse-keyboard')
            else if(this.game.inputs.mode === Inputs.MODE_TOUCH)
                menuInstance.tabs.goTo('touch')
        })
    }

    setBonfire()
    {
        const position = this.references.items.get('bonfireHashes')[0].position

        // Particles
        let particles = null
        {
            const emissiveMaterial = this.game.materials.getFromName('emissiveOrangeRadialGradient')
    
            const count = 30
            const elevation = uniform(5)
            const positions = new Float32Array(count * 3)
            const scales = new Float32Array(count)
    
    
            for(let i = 0; i < count; i++)
            {
                const i3 = i * 3
    
                const angle = Math.PI * 2 * Math.random()
                const radius = Math.pow(Math.random(), 1.5) * 1
                positions[i3 + 0] = Math.cos(angle) * radius
                positions[i3 + 1] = Math.random()
                positions[i3 + 2] = Math.sin(angle) * radius
    
                scales[i] = 0.02 + Math.random() * 0.06
            }
            
            const positionAttribute = instancedArray(positions, 'vec3').toAttribute()
            const scaleAttribute = instancedArray(scales, 'float').toAttribute()
    
            const material = new THREE.SpriteNodeMaterial()
            material.outputNode = emissiveMaterial.outputNode
    
            const progress = float(0).toVar()
    
            material.positionNode = Fn(() =>
            {
                const newPosition = positionAttribute.toVar()
                progress.assign(newPosition.y.add(this.localTime.mul(newPosition.y)).fract())
    
                newPosition.y.assign(progress.mul(elevation))
                newPosition.xz.addAssign(this.game.wind.direction.mul(progress))
    
                const progressHide = step(0.8, progress).mul(100)
                newPosition.y.addAssign(progressHide)
                
                return newPosition
            })()
            material.scaleNode = Fn(() =>
            {
                const progressScale = progress.remapClamp(0.5, 1, 1, 0)
                return scaleAttribute.mul(progressScale)
            })()
    
            const geometry = new THREE.CircleGeometry(0.5, 8)
    
            particles = new THREE.Mesh(geometry, material)
            particles.visible = false
            particles.position.copy(position)
            particles.count = count
            this.game.scene.add(particles)
        }

        // Hashes
        {
            const alphaNode = Fn(() =>
            {
                const baseUv = uv(1)
                const distanceToCenter = baseUv.sub(0.5).length()
    
                const voronoi = texture(
                    this.game.noises.voronoi,
                    baseUv
                ).g
    
                voronoi.subAssign(distanceToCenter.remap(0, 0.5, 0.3, 0))
    
                return voronoi
            })()
    
            const material = new MeshDefaultMaterial({
                colorNode: color(0x6F6A87),
                alphaNode: alphaNode,
                hasWater: false,
                hasLightBounce: false
            })
    
            const mesh = this.references.items.get('bonfireHashes')[0]
            mesh.material = material
        }

        // Burn
        const burn = this.references.items.get('bonfireBurn')[0]
        burn.visible = false

        // Interactive point
        this.game.interactivePoints.create(
            this.references.items.get('bonfireInteractivePoint')[0].position,
            'Res(e)t',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.reset()

                gsap.delayedCall(2, () =>
                {
                    // Bonfire
                    particles.visible = true
                    burn.visible = true
                    this.game.ticker.wait(2, () =>
                    {
                        particles.geometry.boundingSphere.center.y = 2
                        particles.geometry.boundingSphere.radius = 2
                    })

                    // Sound
                    this.game.audio.groups.get('campfire').items[0].positions.push(position)
                })
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'landing')
        })
        this.events.on('boundingOut', () =>
        {
            this.game.achievements.setProgress('landingLeave', 1)
        })
    }

    update()
    {
        this.localTime.value += this.game.ticker.deltaScaled * 0.1
    }
}