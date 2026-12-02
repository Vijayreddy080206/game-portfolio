import { Events } from './Events.js'
import { Game } from './Game.js'
import { Tabs } from './Tabs.js'
import projectsData from '../data/projects.js'

export class Modals
{
    static OPEN = 1
    static OPENING = 2
    static CLOSED = 3
    static CLOSING = 4
    
    constructor()
    {
        this.game = Game.getInstance()
        this.state = Modals.CLOSED
        this.element = document.querySelector('.js-modals')
        this.current = null
        this.pending = null
        this.default = null
        this.events = new Events()

        this.setClose()
        this.setItems()
        this.setCv()
        this.preopen()
        
        this.element.addEventListener('transitionend', () =>
        {
            this.onTransitionEnded()
        })
    }

    onTransitionEnded()
    {
        if(this.state === Modals.OPENING)
        {
            this.state = Modals.OPEN
            this.events.trigger('opened')
            this.current.events.trigger('opened')
        }
        else if(this.state === Modals.CLOSING)
        {
            this.state = Modals.CLOSED
            this.events.trigger('closed')
            this.current.events.trigger('closed')
            this.current.element.classList.remove('is-displayed')
            this.current = null
            
            // Pending => Open pending
            if(this.pending)
            {
                this.open(this.pending)
                this.pending = null
            }

            // No pending => Fully hide
            else
            {
                this.element.classList.remove('is-displayed')
            }
        }
    }

    setItems()
    {
        const elements = this.element.querySelectorAll('.js-modal')
        
        this.items = new Map()
        
        for(const element of elements)
        {
            const name = element.dataset.name

            const item = {
                name: name,
                element: element,
                isOpen: false,
                tabs: null,
                mainFocus: element.querySelector('.js-main-focus'),
                events: new Events()
            }

            const tabsElement = element.querySelector('.js-tabs')

            if(tabsElement)
                item.tabs = new Tabs(tabsElement)

            this.items.set(name, item)

            if(typeof element.dataset.default !== 'undefined')
                this.default = item
        }
    }

    setClose()
    {
        const closeElements = this.element.querySelectorAll('.js-close')

        for(const element of closeElements)
        {
            element.addEventListener('click', () =>
            {
                this.pending = null
                this.close()
            })
        }

        this.element.addEventListener('click', (event) =>
        {
            if(event.target === this.element)
                this.close()
        })
    }

    open(name)
    {
        const item = this.items.get(name)

        if(!item)
            return

        // Already visible => Set pending
        if(this.state === Modals.OPEN || this.state === Modals.OPENING)
        {
            if(item === this.current)
                return

            this.pending = name
            this.close()
        }
        // Already closing => Set (or change) pending
        else if(this.state === Modals.CLOSING)
        {
            this.pending = name
        }
        // Currently closed => Open immediately
        else if(this.state === Modals.CLOSED)
        {
            // Sound
            const sound = this.game.audio.groups.get('click')
            if(sound)
                sound.play(true)

            this.element.classList.add('is-displayed')
            item.element.classList.add('is-displayed')

            requestAnimationFrame(() =>
            {
                requestAnimationFrame(() =>
                {
                    this.element.classList.add('is-visible')

                    // Tabs resize
                    if(item.tabs)
                        item.tabs.resize()

                    // Focus
                    if(item.mainFocus)
                        item.mainFocus.focus()
                })
            })

            this.state = Modals.OPENING
            this.current = item
            this.game.inputs.filters.clear()
            this.game.inputs.filters.add('modal')

            item.isOpen = true
            this.events.trigger('open')
            item.events.trigger('open')
        }
    }

    close()
    {
        if(this.state === Modals.CLOSING || this.state === Modals.CLOSED)
            return

        // Sound
        const sound = this.game.audio.groups.get('click')
        if(sound)
            sound.play(false)

        this.element.classList.remove('is-visible')

        this.state = Modals.CLOSING
        this.current.isOpen = false
        this.events.trigger('close')
        this.current.events.trigger('close')
    }

    setCv()
    {
        const trigger = document.querySelector('.js-cv-trigger')
        if(trigger)
        {
            trigger.addEventListener('click', (event) =>
            {
                event.preventDefault()
                this.open('cv')
            })
            trigger.addEventListener('keydown', (event) =>
            {
                if(event.key === ' ' || event.key === 'Enter')
                {
                    event.preventDefault()
                    this.open('cv')
                }
            })
        }

        const printBtn = this.element.querySelector('.js-cv-print')
        if(printBtn)
        {
            printBtn.addEventListener('click', () =>
            {
                window.print()
            })
        }

        const grid = this.element.querySelector('.js-cv-projects')
        if(grid)
        {
            const summaries = {
                'F1 Race Strategy Engine': 'Monte Carlo Tree Search pit-wall strategy simulator with live tyre degradation modeling and real-time WebSocket telemetry dashboards.',
                'Engineer GP — F1 24 AI': 'Live F1 24 AI race engineer processing UDP telemetry, sector deltas, rival gaps, ERS battery, fuel load, and weather radar for pit-wall audio coaching.',
                'Ionic Pulse UHNI Wealth MIS': 'Automated ₹850 Cr UHNI wealth reconciliation suite with MySQL/Python pipelines, a 2-page Power BI executive dashboard, and Excel exception reporting.',
                'GenAI University Assistant': 'Production RAG platform with PII scrubbing, Google OAuth 2.0, multi-tier Docker microservices (Nginx/Express/FastAPI), CI/CD, and 18 automated tests.',
                'Multi-Agent YouTube Studio': 'Cyclic Actor-Critic multi-agent studio orchestrating scriptwriting, quality rubrics, and parallel SEO/thumbnail optimization agents.',
                'NeuroLens EdTech Analyzer': 'Cognitive-load video analytics platform powered by Meta’s TRIBE v2 neural model to measure learner engagement and complexity.',
                'Memory Forensics (MFAT)': 'Automated memory dump forensics & YARA malware scanning capstone with full-stack MERN dashboard and Jenkins CI/CD pipeline.',
                'Hospital Readmission & Fairness': 'Clinical diabetes readmission pipeline comparing Logistic Regression, Decision Trees, and Random Forest with demographic subgroup fairness evaluation.',
                'Hoshitha Boutique (MERN)': 'End-to-end full-stack e-commerce web application built from Figma designs with secure authentication, deployed on Vercel and Render.'
            }

            grid.innerHTML = ''
            for(const proj of projectsData)
            {
                const card = document.createElement('a')
                card.className = 'cv-project-card'
                card.href = proj.url
                card.target = '_blank'
                card.rel = 'noreferrer'

                const titleEl = document.createElement('div')
                titleEl.className = 'cv-project-title'
                titleEl.textContent = proj.title

                const descEl = document.createElement('div')
                descEl.className = 'cv-project-desc'
                descEl.textContent = summaries[proj.title] || proj.attributes?.at || ''

                const tagsEl = document.createElement('div')
                tagsEl.className = 'cv-project-tags'
                const roles = Array.isArray(proj.attributes?.role) ? proj.attributes.role : [proj.attributes?.role].filter(Boolean)
                tagsEl.textContent = roles.join(' · ')

                card.appendChild(titleEl)
                card.appendChild(descEl)
                card.appendChild(tagsEl)
                grid.appendChild(card)
            }
        }
    }

    preopen()
    {
        if(this.game.debug.active)
            return

        this.items.forEach((item) => 
        {
            // Is preopened
            if(typeof item.element.dataset.preopen !== 'undefined')
            {
                this.open(item.name)               
            }
        })
    }
}