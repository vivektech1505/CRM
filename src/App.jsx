import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Search,
  Settings,
  RefreshCw,
  LayoutGrid,
  SlidersHorizontal,
  Filter,
  Pin,
  Plus,
  Download,
  User,
  Mail,
  ChevronDown,
  ChevronUp,
  Trash2,
  Edit3,
  MoreVertical,
  Check,
  X,
  ListTodo,
  AlertCircle
} from 'lucide-react'
import initialLeads from './leadsData.json'
import './App.css'

function App() {
  // --- Leads State (with localStorage persistence) ---
  const [leads, setLeads] = useState(() => {
    const saved = localStorage.getItem('salesforce_leads')
    return saved ? JSON.parse(saved) : initialLeads
  })

  useEffect(() => {
    localStorage.setItem('salesforce_leads', JSON.stringify(leads))
  }, [leads])

  // --- UI Control States ---
  const [selectedLeadIds, setSelectedLeadIds] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [activeView, setActiveView] = useState(() => {
    return localStorage.getItem('salesforce_default_view') || 'recently_viewed'
  })
  const [isPinned, setIsPinned] = useState(() => {
    const pinnedView = localStorage.getItem('salesforce_default_view')
    return pinnedView !== null
  })
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [viewDropdownOpen, setViewDropdownOpen] = useState(false)
  const [rowMenuOpenId, setRowMenuOpenId] = useState(null)
  
  // --- Sorting State ---
  const [sortField, setSortField] = useState('name')
  const [sortDirection, setSortDirection] = useState('asc')

  // --- Filtering State ---
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState('All')

  // --- To-Do Utility State ---
  const [isTodoOpen, setIsTodoOpen] = useState(false)
  const [todos, setTodos] = useState(() => {
    const saved = localStorage.getItem('salesforce_todos')
    return saved ? JSON.parse(saved) : [
      { id: 1, text: "Follow up with Rajesh R on CEO proposal", completed: false, leadId: 1, createdAt: new Date().toLocaleDateString() },
      { id: 2, text: "Verify Ram R's contact phone number", completed: false, leadId: 2, createdAt: new Date().toLocaleDateString() }
    ]
  })
  const [newTodoText, setNewTodoText] = useState('')
  const [newTodoLeadId, setNewTodoLeadId] = useState('')

  useEffect(() => {
    localStorage.setItem('salesforce_todos', JSON.stringify(todos))
  }, [todos])

  // --- Toast Notification State ---
  const [toasts, setToasts] = useState([])

  const addToast = (message, type = 'success') => {
    const id = Date.now()
    setToasts((prev) => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4000)
  }

  // --- Modals State ---
  const [activeModal, setActiveModal] = useState(null) // 'new' | 'edit' | 'import' | 'change_status' | 'change_owner' | 'send_email'
  const [newLead, setNewLead] = useState({
    name: '',
    title: '',
    company: '',
    phone: '',
    email: '',
    leadStatus: 'New',
    ownerAlias: 'rr'
  })
  const [editingLead, setEditingLead] = useState(null)
  const [importText, setImportText] = useState('')
  const [bulkStatus, setBulkStatus] = useState('New')
  const [bulkOwner, setBulkOwner] = useState('rr')
  const [emailDetails, setEmailDetails] = useState({
    to: '',
    subject: '',
    body: ''
  })

  // --- Ref handles for clicking outside menus ---
  const viewDropdownRef = useRef(null)
  const rowMenuRef = useRef(null)

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (viewDropdownOpen && viewDropdownRef.current && !viewDropdownRef.current.contains(e.target)) {
        setViewDropdownOpen(false)
      }
      if (rowMenuOpenId !== null && rowMenuRef.current && !rowMenuRef.current.contains(e.target)) {
        setRowMenuOpenId(null)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [viewDropdownOpen, rowMenuOpenId])

  // --- View Filter Computations ---
  const viewsList = {
    recently_viewed: 'Recently Viewed',
    all: 'All Open Leads',
    my_leads: 'My Leads',
    closed_leads: 'Closed Leads'
  }

  // --- Filter and Search Logic ---
  const filteredLeads = useMemo(() => {
    return leads
      .filter((lead) => {
        // 1. View Filter
        if (activeView === 'my_leads') {
          return lead.ownerAlias === 'rr'
        }
        if (activeView === 'closed_leads') {
          return lead.leadStatus.includes('Closed')
        }
        if (activeView === 'recently_viewed') {
          // Simulate recently viewed by showing the first 6 items
          return lead.id <= 6
        }
        return true // 'all' view shows everything
      })
      .filter((lead) => {
        // 2. Extra status filtering from side control
        if (statusFilter !== 'All') {
          return lead.leadStatus === statusFilter
        }
        return true
      })
      .filter((lead) => {
        // 3. Search query match
        if (!searchQuery.trim()) return true
        const query = searchQuery.toLowerCase()
        return (
          lead.name?.toLowerCase().includes(query) ||
          lead.title?.toLowerCase().includes(query) ||
          lead.company?.toLowerCase().includes(query) ||
          lead.phone?.toLowerCase().includes(query) ||
          lead.email?.toLowerCase().includes(query) ||
          lead.leadStatus?.toLowerCase().includes(query) ||
          lead.ownerAlias?.toLowerCase().includes(query)
        )
      })
  }, [leads, activeView, statusFilter, searchQuery])

  // --- Sorting Logic ---
  const sortedLeads = useMemo(() => {
    const sorted = [...filteredLeads]
    sorted.sort((a, b) => {
      let aVal = (a[sortField] || '').toString().toLowerCase()
      let bVal = (b[sortField] || '').toString().toLowerCase()
      
      if (sortField === 'id') {
        aVal = a.id
        bVal = b.id
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
    return sorted
  }, [filteredLeads, sortField, sortDirection])

  // --- Reset selection when filtered leads change ---
  useEffect(() => {
    setSelectedLeadIds((prev) => {
      const currentFilteredIds = filteredLeads.map(l => l.id)
      return prev.filter(id => currentFilteredIds.includes(id))
    })
  }, [filteredLeads])

  // --- Operations ---

  // Pin current view
  const handlePinToggle = () => {
    if (isPinned) {
      localStorage.removeItem('salesforce_default_view')
      setIsPinned(false)
      addToast('Unpinned view', 'info')
    } else {
      localStorage.setItem('salesforce_default_view', activeView)
      setIsPinned(true)
      addToast(`Pinned view: ${viewsList[activeView]}`, 'success')
    }
  }

  // Detect pin state changes on active view update
  useEffect(() => {
    const pinnedView = localStorage.getItem('salesforce_default_view')
    setIsPinned(pinnedView === activeView)
  }, [activeView])

  // Refresh simulation
  const handleRefresh = () => {
    setIsRefreshing(true)
    setTimeout(() => {
      setIsRefreshing(false)
      addToast('List view updated a few seconds ago', 'success')
    }, 6000)
  }

  // Row selection
  const handleSelectRow = (id) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  // Select all rows currently filtered
  const handleSelectAll = () => {
    const allFilteredIds = filteredLeads.map((lead) => lead.id)
    const allSelected = allFilteredIds.every((id) => selectedLeadIds.includes(id))

    if (allSelected) {
      setSelectedLeadIds((prev) => prev.filter((id) => !allFilteredIds.includes(id)))
    } else {
      setSelectedLeadIds((prev) => {
        const otherSelected = prev.filter((id) => !allFilteredIds.includes(id))
        return [...otherSelected, ...allFilteredIds]
      })
    }
  }

  // Sorting header click
  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  // Lead creation
  const handleCreateLead = (e) => {
    e.preventDefault()
    if (!newLead.name.trim()) {
      addToast('Name is a required field', 'error')
      return
    }
    const newId = leads.length > 0 ? Math.max(...leads.map((l) => l.id)) + 1 : 1
    const createdRecord = {
      id: newId,
      ...newLead
    }
    setLeads((prev) => [createdRecord, ...prev])
    setActiveModal(null)
    setNewLead({
      name: '',
      title: '',
      company: '',
      phone: '',
      email: '',
      leadStatus: 'New',
      ownerAlias: 'rr'
    })
    addToast(`Lead "${createdRecord.name}" was successfully created.`, 'success')
  }

  // Lead editing load
  const openEditModal = (lead) => {
    setEditingLead(lead)
    setRowMenuOpenId(null)
    setActiveModal('edit')
  }

  const handleUpdateLead = (e) => {
    e.preventDefault()
    if (!editingLead.name.trim()) {
      addToast('Name is a required field', 'error')
      return
    }
    setLeads((prev) => prev.map((l) => (l.id === editingLead.id ? editingLead : l)))
    setActiveModal(null)
    addToast(`Lead "${editingLead.name}" was successfully updated.`, 'success')
    setEditingLead(null)
  }

  // Lead deletion
  const handleDeleteLead = (id, name) => {
    setLeads((prev) => prev.filter((l) => l.id !== id))
    setSelectedLeadIds((prev) => prev.filter((item) => item !== id))
    setRowMenuOpenId(null)
    addToast(`Lead "${name}" was deleted.`, 'success')
  }

  // Bulk Status Update
  const handleBulkStatusUpdate = () => {
    if (selectedLeadIds.length === 0) return
    setLeads((prev) =>
      prev.map((l) =>
        selectedLeadIds.includes(l.id) ? { ...l, leadStatus: bulkStatus } : l
      )
    )
    addToast(`Updated status to "${bulkStatus}" for ${selectedLeadIds.length} lead(s).`, 'success')
    setSelectedLeadIds([])
    setActiveModal(null)
  }

  // Bulk Owner Update
  const handleBulkOwnerUpdate = () => {
    if (selectedLeadIds.length === 0) return
    setLeads((prev) =>
      prev.map((l) =>
        selectedLeadIds.includes(l.id) ? { ...l, ownerAlias: bulkOwner } : l
      )
    )
    addToast(`Updated owner alias to "${bulkOwner}" for ${selectedLeadIds.length} lead(s).`, 'success')
    setSelectedLeadIds([])
    setActiveModal(null)
  }

  // Email simulation initialization
  const openEmailModal = () => {
    if (selectedLeadIds.length === 0) {
      addToast('Please select at least one Lead to send an email.', 'error')
      return
    }
    const targetLead = leads.find((l) => l.id === selectedLeadIds[0])
    if (!targetLead?.email) {
      addToast(`First selected lead (${targetLead?.name}) has no email address.`, 'error')
      return
    }
    setEmailDetails({
      to: targetLead.email,
      subject: `Introduction regarding our discussion`,
      body: `Hi ${targetLead.name},\n\nI hope you are doing well.\n\nBest regards,\nSales Representative`
    })
    setActiveModal('send_email')
  }

  const handleSendEmail = (e) => {
    e.preventDefault()
    if (!emailDetails.to.trim()) {
      addToast('Recipient email is required', 'error')
      return
    }
    // Simulate API call
    addToast(`Email successfully sent to ${emailDetails.to}`, 'success')
    setActiveModal(null)
    setSelectedLeadIds([])
  }

  // JSON importer sample loader
  const handleOpenImportModal = () => {
    const placeholder = JSON.stringify(
      [
        {
          "name": "Jane Watson",
          "title": "COO",
          "company": "MedTech",
          "phone": "(415) 301-4455",
          "email": "jane@medtech.org",
          "leadStatus": "New",
          "ownerAlias": "jw"
        }
      ],
      null,
      2
    )
    setImportText(placeholder)
    setActiveModal('import')
  }

  // Import JSON action
  const handleImportJSON = () => {
    try {
      const parsed = JSON.parse(importText)
      const listToImport = Array.isArray(parsed) ? parsed : [parsed]
      
      const validatedList = listToImport.map((item, idx) => {
        if (!item.name) {
          throw new Error(`Record #${idx + 1} is missing the required "name" key.`)
        }
        return {
          id: Date.now() + idx,
          name: item.name,
          title: item.title || '',
          company: item.company || '',
          phone: item.phone || '',
          email: item.email || '',
          leadStatus: item.leadStatus || 'New',
          ownerAlias: item.ownerAlias || 'rr'
        }
      })

      setLeads((prev) => [...validatedList, ...prev])
      setActiveModal(null)
      addToast(`Successfully imported ${validatedList.length} lead(s).`, 'success')
    } catch (err) {
      addToast(`Import Failed: ${err.message}`, 'error')
    }
  }

  // --- To-Do Utilities ---
  const handleAddTodo = (e) => {
    e.preventDefault()
    if (!newTodoText.trim()) return

    const newTodo = {
      id: Date.now(),
      text: newTodoText,
      completed: false,
      leadId: newTodoLeadId ? Number(newTodoLeadId) : null,
      createdAt: new Date().toLocaleDateString()
    }
    setTodos((prev) => [newTodo, ...prev])
    setNewTodoText('')
    setNewTodoLeadId('')
    addToast('Task added to utility board', 'success')
  }

  const handleToggleTodo = (id) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    )
  }

  const handleDeleteTodo = (id) => {
    setTodos((prev) => prev.filter((t) => t.id !== id))
    addToast('Task removed', 'info')
  }

  // Returns CSS Status class helper
  const getStatusClass = (status) => {
    const s = status.toLowerCase()
    if (s.includes('new')) return 'new'
    if (s.includes('working') || s.includes('contacted')) return 'working'
    if (s.includes('converted')) return 'converted'
    return 'closed'
  }

  return (
    <div className="app-container">
      {/* Toast Alert Banner */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`salesforce-toast ${toast.type}`}>
            <span className="toast-message">{toast.message}</span>
            <button className="toast-close" onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}>
              <X size={16} />
            </button>
          </div>
        ))}
      </div>

      {/* Main Container */}
      <div className="main-content">
        <div className="list-view-card">
          
          {/* Salesforce Header */}
          <div className="salesforce-header">
            <div className="header-row-1">
              <div className="header-left">
                <div className="leads-icon-container">
                  {/* Lead custom star icon */}
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z" fill="none"/>
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                </div>
                <div className="title-area">
                  <span className="title-sub">Leads</span>
                  <div className="title-main-container" ref={viewDropdownRef}>
                    <h1 className="title-main" onClick={() => setViewDropdownOpen(!viewDropdownOpen)}>
                      {viewsList[activeView]}
                      <ChevronDown className="title-chevron" size={16} />
                    </h1>
                    <button 
                      className={`pin-button ${isPinned ? 'pinned' : ''}`} 
                      onClick={handlePinToggle}
                      title={isPinned ? 'Unpin this view' : 'Pin this view'}
                    >
                      <Pin size={14} fill={isPinned ? 'currentColor' : 'none'} />
                    </button>

                    {viewDropdownOpen && (
                      <div className="view-dropdown">
                        {Object.entries(viewsList).map(([key, value]) => (
                          <div
                            key={key}
                            className={`view-dropdown-item ${activeView === key ? 'active' : ''}`}
                            onClick={() => {
                              setActiveView(key)
                              setViewDropdownOpen(false)
                            }}
                          >
                            <span>{value}</span>
                            {activeView === key && <Check size={14} className="text-brand" />}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="header-right-buttons">
                <button className="slds-button" onClick={() => setActiveModal('new')}>
                  <Plus size={14} /> New
                </button>
                <button className="slds-button" onClick={handleOpenImportModal}>
                  <Download size={14} /> Import
                </button>
                <button 
                  className="slds-button" 
                  onClick={() => selectedLeadIds.length > 0 ? setActiveModal('change_status') : addToast('Select records to update status.', 'error')}
                  disabled={selectedLeadIds.length === 0}
                >
                  Change Status
                </button>
                <button 
                  className="slds-button" 
                  onClick={() => selectedLeadIds.length > 0 ? setActiveModal('change_owner') : addToast('Select records to change owner.', 'error')}
                  disabled={selectedLeadIds.length === 0}
                >
                  <User size={14} /> Change Owner
                </button>
                <button 
                  className="slds-button" 
                  onClick={openEmailModal}
                  disabled={selectedLeadIds.length === 0}
                >
                  <Mail size={14} /> Send Email
                </button>
              </div>
            </div>

            {/* Header Metadata and Controls */}
            <div className="header-row-2">
              <div className="header-metadata">
                {filteredLeads.length} items
                {selectedLeadIds.length > 0 && ` • Selected ${selectedLeadIds.length} items`}
                <span> • Updated {isRefreshing ? 'refreshing...' : 'a few seconds ago'}</span>
              </div>
              <div className="header-controls">
                {/* Search Bar */}
                <div className="search-container">
                  <Search size={14} className="search-icon" />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search this list..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Icons control group */}
                <div className="controls-group">
                  <button className="control-btn" onClick={() => addToast('Open list view settings', 'info')} title="List View Settings">
                    <Settings size={14} />
                    <ChevronDown size={10} style={{ marginLeft: '1px' }} />
                  </button>
                  <button className="control-btn" onClick={() => addToast('Toggle layout grid', 'info')} title="Change View Layout">
                    <LayoutGrid size={14} />
                    <ChevronDown size={10} style={{ marginLeft: '1px' }} />
                  </button>
                  <button className={`control-btn ${isRefreshing ? 'active' : ''}`} onClick={handleRefresh} title="Refresh records" disabled={isRefreshing}>
                    <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
                  </button>
                  <button className="control-btn" onClick={() => addToast('Sort configuration menu', 'info')} title="Sort list">
                    <SlidersHorizontal size={14} />
                  </button>
                  <button 
                    className="control-btn" 
                    onClick={() => {
                      if (selectedLeadIds.length === 1) {
                        const target = leads.find(l => l.id === selectedLeadIds[0])
                        openEditModal(target)
                      } else {
                        addToast('Select exactly one lead row to edit using its inline menu or edit button.', 'info')
                      }
                    }} 
                    title="Edit lead"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button 
                    className={`control-btn ${filterPanelOpen ? 'active' : ''}`} 
                    onClick={() => setFilterPanelOpen(!filterPanelOpen)} 
                    title="Filters panel"
                  >
                    <Filter size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Inner Layout with filters sidebar and table */}
          <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
            
            {/* Table Area */}
            <div className="table-container">
              <table className="slds-table">
                <thead>
                  <tr>
                    <th className="cell-index">#</th>
                    <th className="cell-center">
                      <input
                        type="checkbox"
                        className="slds-checkbox"
                        checked={filteredLeads.length > 0 && filteredLeads.every((lead) => selectedLeadIds.includes(lead.id))}
                        onChange={handleSelectAll}
                      />
                    </th>
                    <th className="sortable" onClick={() => handleSort('name')}>
                      <div className="th-content">
                        Name
                        {sortField === 'name' ? (sortDirection === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ChevronDown className="th-chevron" size={12} />}
                      </div>
                    </th>
                    <th className="sortable" onClick={() => handleSort('title')}>
                      <div className="th-content">
                        Title
                        {sortField === 'title' ? (sortDirection === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ChevronDown className="th-chevron" size={12} />}
                      </div>
                    </th>
                    <th className="sortable" onClick={() => handleSort('company')}>
                      <div className="th-content">
                        Company
                        {sortField === 'company' ? (sortDirection === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ChevronDown className="th-chevron" size={12} />}
                      </div>
                    </th>
                    <th className="sortable" onClick={() => handleSort('phone')}>
                      <div className="th-content">
                        Phone
                        {sortField === 'phone' ? (sortDirection === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ChevronDown className="th-chevron" size={12} />}
                      </div>
                    </th>
                    <th className="sortable" onClick={() => handleSort('email')}>
                      <div className="th-content">
                        Email
                        {sortField === 'email' ? (sortDirection === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ChevronDown className="th-chevron" size={12} />}
                      </div>
                    </th>
                    <th className="sortable" onClick={() => handleSort('leadStatus')}>
                      <div className="th-content">
                        Lead Status
                        {sortField === 'leadStatus' ? (sortDirection === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ChevronDown className="th-chevron" size={12} />}
                      </div>
                    </th>
                    <th className="sortable" onClick={() => handleSort('ownerAlias')}>
                      <div className="th-content">
                        Owner Alias
                        {sortField === 'ownerAlias' ? (sortDirection === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : <ChevronDown className="th-chevron" size={12} />}
                      </div>
                    </th>
                    <th className="cell-center" style={{ width: '2.5rem' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {sortedLeads.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ textAlign: 'center', padding: '3rem', color: '#706e6b' }}>
                        <AlertCircle size={24} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
                        <div>No items to display. Try adjusting filters or import records.</div>
                      </td>
                    </tr>
                  ) : (
                    sortedLeads.map((lead, index) => (
                      <tr 
                        key={lead.id} 
                        className={selectedLeadIds.includes(lead.id) ? 'selected' : ''}
                      >
                        <td className="cell-index">{index + 1}</td>
                        <td className="cell-center">
                          <input
                            type="checkbox"
                            className="slds-checkbox"
                            checked={selectedLeadIds.includes(lead.id)}
                            onChange={() => handleSelectRow(lead.id)}
                          />
                        </td>
                        <td>
                          <span className="slds-link" onClick={() => openEditModal(lead)}>
                            {lead.name}
                          </span>
                        </td>
                        <td>{lead.title || '-'}</td>
                        <td>
                          {lead.company ? (
                            <span className="slds-link">{lead.company}</span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td>{lead.phone || '-'}</td>
                        <td>
                          {lead.email ? (
                            <a href={`mailto:${lead.email}`} className="slds-link">
                              {lead.email}
                            </a>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td>
                          <span className={`status-badge ${getStatusClass(lead.leadStatus)}`}>
                            {lead.leadStatus}
                          </span>
                        </td>
                        <td>{lead.ownerAlias}</td>
                        <td className="cell-center" style={{ overflow: 'visible' }}>
                          <div className="row-action-menu-container">
                            <button
                              className="row-actions-btn"
                              onClick={(e) => {
                                e.stopPropagation()
                                setRowMenuOpenId(rowMenuOpenId === lead.id ? null : lead.id)
                              }}
                            >
                              <MoreVertical size={14} />
                            </button>
                            {rowMenuOpenId === lead.id && (
                              <div className="row-action-menu" ref={rowMenuRef}>
                                <button className="row-action-item" onClick={() => openEditModal(lead)}>
                                  Edit
                                </button>
                                <button
                                  className="row-action-item delete"
                                  onClick={() => handleDeleteLead(lead.id, lead.name)}
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Filter Sidebar Panel */}
            {filterPanelOpen && (
              <div style={{
                width: '16rem',
                borderLeft: '1px solid var(--slds-color-border)',
                backgroundColor: 'white',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '0.875rem', fontWeight: 700 }}>Filters</h3>
                  <button 
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--slds-color-text-label)' }}
                    onClick={() => setFilterPanelOpen(false)}
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="form-group">
                  <label>Lead Status</label>
                  <select 
                    value={statusFilter} 
                    onChange={(e) => setStatusFilter(e.target.value)}
                    style={{ height: '2rem' }}
                  >
                    <option value="All">All Statuses</option>
                    <option value="New">New</option>
                    <option value="Working - Contacted">Working - Contacted</option>
                    <option value="Closed - Converted">Closed - Converted</option>
                    <option value="Closed - Not Converted">Closed - Not Converted</option>
                  </select>
                </div>
                {statusFilter !== 'All' && (
                  <button 
                    className="slds-button" 
                    onClick={() => setStatusFilter('All')}
                    style={{ marginTop: '0.5rem', width: '100%' }}
                  >
                    Clear Filter
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* --- Bottom Utility Bar --- */}
      <div className="salesforce-utility-bar">
        <div className="utility-left">
          <button
            className={`utility-btn ${isTodoOpen ? 'active' : ''}`}
            onClick={() => setIsTodoOpen(!isTodoOpen)}
          >
            <ListTodo size={14} />
            <span>To Do List</span>
            <span style={{
              backgroundColor: '#514f4d',
              color: 'white',
              borderRadius: '50%',
              width: '1.125rem',
              height: '1.125rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyhttp: 'center',
              justifyContent: 'center',
              fontSize: '0.6875rem',
              fontWeight: 'bold'
            }}>
              {todos.filter(t => !t.completed).length}
            </span>
          </button>
        </div>
        <div style={{ fontSize: '0.75rem', color: '#706e6b' }}>
          Salesforce Interview Sandbox
        </div>
      </div>

      {/* --- To-Do Drawer --- */}
      {isTodoOpen && (
        <div className="todo-drawer">
          <div className="todo-header">
            <h3><ListTodo size={16} /> My Tasks</h3>
            <button className="modal-close-btn" onClick={() => setIsTodoOpen(false)}>
              <X size={16} />
            </button>
          </div>
          <div className="todo-body">
            <form onSubmit={handleAddTodo} className="todo-input-row">
              <input
                type="text"
                placeholder="Add task details..."
                value={newTodoText}
                onChange={(e) => setNewTodoText(e.target.value)}
                required
              />
              <select 
                value={newTodoLeadId}
                onChange={(e) => setNewTodoLeadId(e.target.value)}
                style={{ width: '6.5rem', height: '2rem', padding: '0 0.25rem', border: '1px solid var(--slds-color-border)', borderRadius: '0.25rem', fontSize: '0.75rem' }}
              >
                <option value="">No Link</option>
                {leads.map(l => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
              <button type="submit" className="slds-button slds-button-brand" style={{ padding: '0 0.5rem' }}>
                Add
              </button>
            </form>

            <ul className="todo-list">
              {todos.length === 0 ? (
                <div className="todo-empty">All caught up! Add tasks to prep for interviews.</div>
              ) : (
                todos.map((todo) => {
                  const linkedLead = leads.find(l => l.id === todo.leadId)
                  return (
                    <li key={todo.id} className={`todo-item ${todo.completed ? 'completed' : ''}`}>
                      <div className="todo-item-left">
                        <input
                          type="checkbox"
                          className="slds-checkbox"
                          checked={todo.completed}
                          onChange={() => handleToggleTodo(todo.id)}
                        />
                        <div>
                          <div className="todo-text">{todo.text}</div>
                          <div className="todo-meta">
                            {todo.createdAt} {linkedLead && `• Link: ${linkedLead.name}`}
                          </div>
                        </div>
                      </div>
                      <button className="todo-delete-btn" onClick={() => handleDeleteTodo(todo.id)}>
                        <Trash2 size={12} />
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
          </div>
        </div>
      )}

      {/* --- MODALS AREA --- */}

      {/* 1. New Lead Modal */}
      {activeModal === 'new' && (
        <div className="salesforce-modal-overlay">
          <form className="salesforce-modal" onSubmit={handleCreateLead}>
            <div className="modal-header">
              <h2>New Lead</h2>
              <button type="button" className="modal-close-btn" onClick={() => setActiveModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group">
                  <label>Name *</label>
                  <input
                    type="text"
                    value={newLead.name}
                    onChange={(e) => setNewLead({ ...newLead, name: e.target.value })}
                    placeholder="e.g. Rajesh R"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Title</label>
                  <input
                    type="text"
                    value={newLead.title}
                    onChange={(e) => setNewLead({ ...newLead, title: e.target.value })}
                    placeholder="e.g. CEO"
                  />
                </div>
                <div className="form-group">
                  <label>Company</label>
                  <input
                    type="text"
                    value={newLead.company}
                    onChange={(e) => setNewLead({ ...newLead, company: e.target.value })}
                    placeholder="e.g. ABC Corp"
                  />
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="text"
                    value={newLead.phone}
                    onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })}
                    placeholder="e.g. (234) 561-4561"
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    value={newLead.email}
                    onChange={(e) => setNewLead({ ...newLead, email: e.target.value })}
                    placeholder="e.g. name@company.com"
                  />
                </div>
                <div className="form-group">
                  <label>Lead Status</label>
                  <select
                    value={newLead.leadStatus}
                    onChange={(e) => setNewLead({ ...newLead, leadStatus: e.target.value })}
                  >
                    <option value="New">New</option>
                    <option value="Working - Contacted">Working - Contacted</option>
                    <option value="Closed - Converted">Closed - Converted</option>
                    <option value="Closed - Not Converted">Closed - Not Converted</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Owner Alias</label>
                  <input
                    type="text"
                    value={newLead.ownerAlias}
                    onChange={(e) => setNewLead({ ...newLead, ownerAlias: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="slds-button" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button type="submit" className="slds-button slds-button-brand">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. Edit Lead Modal */}
      {activeModal === 'edit' && editingLead && (
        <div className="salesforce-modal-overlay">
          <form className="salesforce-modal" onSubmit={handleUpdateLead}>
            <div className="modal-header">
              <h2>Edit Lead: {editingLead.name}</h2>
              <button type="button" className="modal-close-btn" onClick={() => setActiveModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-group">
                  <label>Name *</label>
                  <input
                    type="text"
                    value={editingLead.name}
                    onChange={(e) => setEditingLead({ ...editingLead, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Title</label>
                  <input
                    type="text"
                    value={editingLead.title}
                    onChange={(e) => setEditingLead({ ...editingLead, title: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Company</label>
                  <input
                    type="text"
                    value={editingLead.company}
                    onChange={(e) => setEditingLead({ ...editingLead, company: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="text"
                    value={editingLead.phone}
                    onChange={(e) => setEditingLead({ ...editingLead, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    value={editingLead.email}
                    onChange={(e) => setEditingLead({ ...editingLead, email: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Lead Status</label>
                  <select
                    value={editingLead.leadStatus}
                    onChange={(e) => setEditingLead({ ...editingLead, leadStatus: e.target.value })}
                  >
                    <option value="New">New</option>
                    <option value="Working - Contacted">Working - Contacted</option>
                    <option value="Closed - Converted">Closed - Converted</option>
                    <option value="Closed - Not Converted">Closed - Not Converted</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Owner Alias</label>
                  <input
                    type="text"
                    value={editingLead.ownerAlias}
                    onChange={(e) => setEditingLead({ ...editingLead, ownerAlias: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="slds-button" onClick={() => { setActiveModal(null); setEditingLead(null); }}>
                Cancel
              </button>
              <button type="submit" className="slds-button slds-button-brand">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. Import JSON Modal */}
      {activeModal === 'import' && (
        <div className="salesforce-modal-overlay">
          <div className="salesforce-modal large">
            <div className="modal-header">
              <h2>Import Leads (JSON Format)</h2>
              <button className="modal-close-btn" onClick={() => setActiveModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group full-width" style={{ gap: '0.5rem' }}>
                <label>Paste Lead JSON array or single object:</label>
                <textarea
                  className="json-import-textarea"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="[{'name': 'Rajesh R', ...}]"
                  style={{ height: '14rem' }}
                />
                <div style={{ fontSize: '0.75rem', color: 'var(--slds-color-text-label)' }}>
                  * Required: A <code>"name"</code> field for each lead record. Other fields (title, company, phone, email, leadStatus, ownerAlias) will default if omitted.
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="slds-button" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button className="slds-button slds-button-brand" onClick={handleImportJSON}>
                Import Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Change Status Modal */}
      {activeModal === 'change_status' && (
        <div className="salesforce-modal-overlay">
          <div className="salesforce-modal">
            <div className="modal-header">
              <h2>Change Status</h2>
              <button className="modal-close-btn" onClick={() => setActiveModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Select new status for {selectedLeadIds.length} lead(s):</label>
                <select
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value)}
                  style={{ marginTop: '0.5rem' }}
                >
                  <option value="New">New</option>
                  <option value="Working - Contacted">Working - Contacted</option>
                  <option value="Closed - Converted">Closed - Converted</option>
                  <option value="Closed - Not Converted">Closed - Not Converted</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="slds-button" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button className="slds-button slds-button-brand" onClick={handleBulkStatusUpdate}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Change Owner Modal */}
      {activeModal === 'change_owner' && (
        <div className="salesforce-modal-overlay">
          <div className="salesforce-modal">
            <div className="modal-header">
              <h2>Change Owner Alias</h2>
              <button className="modal-close-btn" onClick={() => setActiveModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Enter new owner alias for {selectedLeadIds.length} lead(s):</label>
                <input
                  type="text"
                  value={bulkOwner}
                  onChange={(e) => setBulkOwner(e.target.value)}
                  style={{ marginTop: '0.5rem' }}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="slds-button" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button className="slds-button slds-button-brand" onClick={handleBulkOwnerUpdate}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Send Email Modal */}
      {activeModal === 'send_email' && (
        <div className="salesforce-modal-overlay">
          <form className="salesforce-modal large" onSubmit={handleSendEmail}>
            <div className="modal-header">
              <h2>Send Email</h2>
              <button type="button" className="modal-close-btn" onClick={() => setActiveModal(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="form-group">
                  <label>To (Email Recipient)</label>
                  <input
                    type="email"
                    value={emailDetails.to}
                    onChange={(e) => setEmailDetails({ ...emailDetails, to: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Subject</label>
                  <input
                    type="text"
                    value={emailDetails.subject}
                    onChange={(e) => setEmailDetails({ ...emailDetails, subject: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Body</label>
                  <textarea
                    value={emailDetails.body}
                    onChange={(e) => setEmailDetails({ ...emailDetails, body: e.target.value })}
                    required
                  />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="slds-button" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button type="submit" className="slds-button slds-button-brand">
                Send Email
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  )
}

export default App
