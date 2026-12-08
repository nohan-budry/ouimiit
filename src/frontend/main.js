import Alpine from 'alpinejs';

const pollEndpoint = `${import.meta.env.BASE_URL}api/poll`;

function planner() {
    return {
        config: { users: [], dates: [] },
        responses: {},
        currentUser: '',
        isSaving: false,
        pendingSaves: [],
        pollId: '',
        joinId: '',
        joinError: '',
        createForm: {
            id: '',
            users: [],
            dates: [],
            minPeople: ''
        },
        generateRandomId() {
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
            let result = '';
            for (let i = 0; i < 16; i++) {
                result += chars.charAt(Math.floor(Math.random() * chars.length));
            }
            return result;
        },
        addUser() {
            this.createForm.users.push('');
        },
        removeUser(index) {
            this.createForm.users.splice(index, 1);
        },
        addDate() {
            let nextDate = '';
            if (this.createForm.dates.length > 0) {
                const lastDateStr = this.createForm.dates[this.createForm.dates.length - 1];
                if (lastDateStr) {
                    const lastDate = new Date(lastDateStr);
                    if (!isNaN(lastDate.getTime())) {
                        lastDate.setDate(lastDate.getDate() + 1);
                        nextDate = lastDate.toISOString().split('T')[0];
                    }
                }
            }
            if (!nextDate) {
                nextDate = new Date().toISOString().split('T')[0];
            }
            this.createForm.dates.push(nextDate);
        },
        removeDate(index) {
            this.createForm.dates.splice(index, 1);
        },
        duplicatePoll() {
            this.createForm.users = [...this.config.users];
            this.createForm.minPeople = this.config.minPeople;
            this.createForm.id = this.generateRandomId();
            // Keep one date by default or copy? Usually when duplicating a poll for a new meeting,
            // you want new dates, so we just keep the default date logic from init or keep current date.
            this.createForm.dates = [new Date().toISOString().split('T')[0]];

            this.pollId = '';
            this.currentUser = '';
            const url = new URL(window.location.href);
            url.searchParams.delete('id');
            window.history.replaceState({}, '', url);

            // Scroll to the creation form
            this.$nextTick(() => {
                document.getElementById('create-poll-island')?.scrollIntoView({ behavior: 'smooth' });
            });
        },
        createError: '',
        isCreating: false,
        async init() {
            this.createForm.id = this.generateRandomId();
            this.createForm.users = ['', '', ''];
            this.createForm.dates = [new Date().toISOString().split('T')[0]];
            this.createForm.minPeople = '';

            const params = new URLSearchParams(window.location.search);
            this.joinId = params.get('id') || '';
            if (this.joinId) {
                const result = await this.loadPoll(this.joinId);
                if (result.ok) {
                    this.pollId = this.joinId;
                } else {
                    this.joinError = result.message;
                }
            }
        },
        pollUrl(id) {
            return `${pollEndpoint}?id=${encodeURIComponent(id)}`;
        },
        async loadPoll(id) {
            const response = await fetch(this.pollUrl(id));
            if (!response.ok) {
                let message = 'Sondage introuvable';
                try {
                    const data = await response.json();
                    message = data.error || message;
                } catch (error) {
                    message = 'Sondage introuvable';
                }
                return { ok: false, message };
            }
            const poll = await response.json();
            this.config = poll.config || { users: [], dates: [] };
            this.responses = poll.responses || {};
            return { ok: true };
        },
        async joinPoll() {
            if (!this.joinId) return;
            this.joinError = '';
            const result = await this.loadPoll(this.joinId);
            if (!result.ok) {
                this.joinError = result.message;
                return;
            }
            this.pollId = this.joinId;
            const url = new URL(window.location.href);
            url.searchParams.set('id', this.pollId);
            window.history.replaceState({}, '', url);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
          formatWeekdayShort(value) {
            const date = new Date(`${value}T00:00:00Z`);
            let weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', timeZone: 'UTC' }).format(date);
            weekday = weekday.replace('.', '');
            return weekday.charAt(0).toUpperCase() + weekday.slice(1, 2) + '.';
        },
        formatDateShortNoYear(value) {
            const date = new Date(`${value}T00:00:00Z`);
            return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(date).replace(/\//g, '.');
        },
        countAvailable(date) {
            return this.config.users.reduce((count, user) => {
                return count + (this.responses[user]?.[date] ? 1 : 0);
            }, 0);
        },
        get minPeople() {
            return Number(this.config.minPeople) || 0;
        },
        toggleAll(available) {
            if (!this.currentUser) return;
            const updates = [];
            this.config.dates.forEach(date => {
                if (!this.responses[this.currentUser]) this.responses[this.currentUser] = {};
                if (this.responses[this.currentUser][date] !== available) {
                    this.responses[this.currentUser][date] = available;
                    updates.push({ date, available });
                }
            });
            if (updates.length > 0) {
                this.queueBulkSave(updates);
            }
        },
        toggleDate(date) {
            if (!this.responses[this.currentUser]) this.responses[this.currentUser] = {};
            const nextValue = !this.responses[this.currentUser][date];
            this.responses[this.currentUser][date] = nextValue;
            this.queueSave(date, nextValue);
        },
        queueSave(date, available) {
            this.pendingSaves.push({
                user: this.currentUser,
                updates: [{ date, available }]
            });
            this.processSaveQueue();
        },
        queueBulkSave(updates) {
            this.pendingSaves.push({
                user: this.currentUser,
                updates
            });
            this.processSaveQueue();
        },
        async processSaveQueue() {
            if (this.isSaving || this.pendingSaves.length === 0) return;
            this.isSaving = true;
            const next = this.pendingSaves[0];
            try {
                const response = await fetch(this.pollUrl(this.pollId), {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(next)
                });
                if (response.ok) {
                    const poll = await response.json();
                    this.config = poll.config || { users: [], dates: [] };
                    this.responses = poll.responses || {};
                    this.pendingSaves.shift();
                }
            } catch (e) {
                console.error("Save failed", e);
            } finally {
                this.isSaving = false;
                this.processSaveQueue();
            }
        },
        async createPoll() {
            if (this.isCreating) return;
            this.createError = '';
            this.isCreating = true;

            const users = this.createForm.users.map(u => u.trim()).filter(u => u !== '');
            const dates = this.createForm.dates.map(d => d.trim()).filter(d => d !== '');

            try {
                const response = await fetch(pollEndpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: this.createForm.id,
                        users: users,
                        dates: dates,
                        minPeople: this.createForm.minPeople
                    })
                });

                const data = await response.json();
                if (!response.ok) {
                    this.createError = data.error || 'Erreur lors de la création';
                    return;
                }

                this.pollId = data.id;
                this.config = data.config;
                this.responses = data.responses;

                const url = new URL(window.location.href);
                url.searchParams.set('id', this.pollId);
                window.history.replaceState({}, '', url);
                window.scrollTo({ top: 0, behavior: 'smooth' });

                // Reset form
                this.createForm.id = this.generateRandomId();
                this.createForm.users = ['', '', ''];
                this.createForm.dates = [new Date().toISOString().split('T')[0]];
                this.createForm.minPeople = '';
            } catch (e) {
                this.createError = 'Erreur réseau';
            } finally {
                this.isCreating = false;
            }
        }
    }
}

Alpine.data('planner', planner);
Alpine.start();
