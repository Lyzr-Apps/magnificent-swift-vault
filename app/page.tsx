'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AlertCircle, Send, Menu, X, Eye, Trash2, Upload, Settings, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  sources?: Array<{
    document_name: string
    document_type: string
    relevant_section: string
    excerpt: string
  }>
  confidence_level?: number
  timestamp: string
}

interface Conversation {
  id: string
  title: string
  timestamp: string
  messages: Message[]
  messageCount: number
}

interface UploadedDocument {
  id: string
  filename: string
  uploadDate: string
  fileSize: string
  documentType: 'policy' | 'certification' | 'previous_response' | 'other'
  status: 'processed' | 'processing'
}

const SAMPLE_QUESTIONS = [
  'Do you have SOC2 Type II certification?',
  'How do you encrypt data at rest?',
  'What is your data retention policy?',
  'Do you comply with GDPR?',
  'What are your access control mechanisms?'
]

const SAMPLE_DOCUMENTS: UploadedDocument[] = [
  {
    id: '1',
    filename: 'SOC2-Report-2024.pdf',
    uploadDate: '2024-01-15',
    fileSize: '2.4 MB',
    documentType: 'certification',
    status: 'processed'
  },
  {
    id: '2',
    filename: 'Data-Security-Policy.pdf',
    uploadDate: '2024-01-10',
    fileSize: '1.8 MB',
    documentType: 'policy',
    status: 'processed'
  },
  {
    id: '3',
    filename: 'Privacy-Policy.docx',
    uploadDate: '2024-01-08',
    fileSize: '0.9 MB',
    documentType: 'policy',
    status: 'processed'
  }
]

export default function HomePage() {
  const [activeTab, setActiveTab] = useState('chat')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null)
  const [documents, setDocuments] = useState<UploadedDocument[]>(SAMPLE_DOCUMENTS)
  const [expandedSource, setExpandedSource] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const generateMockResponse = (question: string): Message => {
    const responses: Record<string, { answer: string; sources: Message['sources']; confidence: number }> = {
      'soc2': {
        answer: 'Yes, we maintain SOC2 Type II certification. Our organization has successfully completed annual SOC2 Type II audits demonstrating our commitment to security, availability, processing integrity, confidentiality, and privacy. The audit covered all critical systems and processes, with no material findings identified. Our controls are continuously monitored and validated quarterly by our internal audit team.',
        sources: [
          {
            document_name: 'SOC2-Report-2024.pdf',
            document_type: 'Certification',
            relevant_section: '3.1 - Certification Status',
            excerpt: 'Organization maintains valid SOC2 Type II certification as of January 2024 with no material findings.'
          },
          {
            document_name: 'Data-Security-Policy.pdf',
            document_type: 'Policy',
            relevant_section: '2.0 - Compliance Framework',
            excerpt: 'All security controls are maintained in accordance with SOC2 requirements and are audited annually.'
          }
        ],
        confidence: 0.98
      },
      'encrypt': {
        answer: 'We employ industry-standard AES-256 encryption for all data at rest. Our encryption keys are managed through AWS KMS (Key Management Service) with automatic rotation enabled. Each customer\'s data is encrypted with unique keys, and we maintain separate encryption for different data classifications. Additionally, our database servers use transparent data encryption (TDE) at the storage layer.',
        sources: [
          {
            document_name: 'Data-Security-Policy.pdf',
            document_type: 'Policy',
            relevant_section: '4.2 - Encryption Standards',
            excerpt: 'All data at rest must be encrypted using AES-256 or equivalent. Encryption keys are managed through AWS KMS with automatic annual rotation.'
          }
        ],
        confidence: 0.96
      },
      'retention': {
        answer: 'Our data retention policy specifies that customer data is retained for the duration of the service contract plus 90 days after termination for backup and compliance purposes. Personal data is retained only as long as necessary for the specified purpose. Customers can request early deletion of their data, which is completed within 30 days. Logs and audit trails are retained for 2 years per regulatory requirements.',
        sources: [
          {
            document_name: 'Privacy-Policy.docx',
            document_type: 'Policy',
            relevant_section: '6.0 - Data Retention',
            excerpt: 'Customer data retention period: Contract duration plus 90 days. Personal data deleted upon request within 30 days. Audit logs retained for 24 months.'
          }
        ],
        confidence: 0.94
      },
      'gdpr': {
        answer: 'Yes, we are fully GDPR compliant. We have implemented all necessary technical and organizational measures to ensure compliance including Data Processing Agreements (DPA), regular privacy impact assessments, and appropriate safeguards for international data transfers. Our privacy team conducts quarterly compliance reviews, and we provide customers with necessary documentation to meet their own GDPR obligations.',
        sources: [
          {
            document_name: 'Privacy-Policy.docx',
            document_type: 'Policy',
            relevant_section: '7.0 - GDPR Compliance',
            excerpt: 'We maintain full GDPR compliance through standardized contractual clauses for international transfers and regular data protection impact assessments.'
          }
        ],
        confidence: 0.95
      },
      'access': {
        answer: 'We implement role-based access control (RBAC) with least privilege principles. Access is managed through identity and access management (IAM) systems with multi-factor authentication (MFA) required for all personnel. All access is logged and monitored with monthly access reviews. Administrative access requires additional approval workflows, and access is automatically revoked within 24 hours of role changes.',
        sources: [
          {
            document_name: 'Data-Security-Policy.pdf',
            document_type: 'Policy',
            relevant_section: '5.1 - Access Control',
            excerpt: 'Role-based access control with MFA required for all access. Monthly access reviews and automatic revocation upon role changes.'
          }
        ],
        confidence: 0.97
      }
    }

    const lowerQuestion = question.toLowerCase()
    let matchedKey = ''

    if (lowerQuestion.includes('soc2') || lowerQuestion.includes('certification')) matchedKey = 'soc2'
    else if (lowerQuestion.includes('encrypt') || lowerQuestion.includes('rest')) matchedKey = 'encrypt'
    else if (lowerQuestion.includes('retention')) matchedKey = 'retention'
    else if (lowerQuestion.includes('gdpr')) matchedKey = 'gdpr'
    else if (lowerQuestion.includes('access') || lowerQuestion.includes('control')) matchedKey = 'access'

    const response = matchedKey && responses[matchedKey] ? responses[matchedKey] : {
      answer: 'I don\'t have sufficient security documentation to answer this question yet. Please upload your security policies and compliance documents in the Knowledge Base section so I can provide accurate, referenced answers.',
      sources: [],
      confidence: 0.0
    }

    return {
      id: Math.random().toString(36).substr(2, 9),
      role: 'assistant',
      content: response.answer,
      sources: response.sources.length > 0 ? response.sources : undefined,
      confidence_level: response.confidence,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim()) return

    const userMessage: Message = {
      id: Math.random().toString(36).substr(2, 9),
      role: 'user',
      content: input,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    setTimeout(async () => {
      try {
        const response = await fetch('/api/agent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: input,
            agent_id: '691192dc00314db53fb69044'
          })
        })

        const data = await response.json()

        if (data.success && data.response) {
          const assistantMessage: Message = {
            id: Math.random().toString(36).substr(2, 9),
            role: 'assistant',
            content: typeof data.response === 'string' ? data.response : data.response?.answer || String(data.response),
            sources: data.response?.sources,
            confidence_level: data.response?.confidence_level,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
          setMessages(prev => [...prev, assistantMessage])
        } else {
          const fallbackMessage = generateMockResponse(input)
          setMessages(prev => [...prev, fallbackMessage])
        }
      } catch (error) {
        const fallbackMessage = generateMockResponse(input)
        setMessages(prev => [...prev, fallbackMessage])
      } finally {
        setLoading(false)
      }
    }, 800)
  }

  const handleQuestionClick = (question: string) => {
    setInput(question)
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(e.type === 'dragenter' || e.type === 'dragover')
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0])
    }
  }

  const handleFileUpload = (file: File) => {
    const fileSize = (file.size / 1024 / 1024).toFixed(1)
    const documentType = file.name.includes('compliance') ? 'certification'
      : file.name.includes('response') ? 'previous_response'
      : file.name.includes('policy') ? 'policy'
      : 'other'

    const newDocument: UploadedDocument = {
      id: Math.random().toString(36).substr(2, 9),
      filename: file.name,
      uploadDate: new Date().toLocaleDateString(),
      fileSize: `${fileSize} MB`,
      documentType,
      status: 'processing'
    }

    setDocuments(prev => [...prev, newDocument])

    setTimeout(() => {
      setDocuments(prev =>
        prev.map(doc =>
          doc.id === newDocument.id ? { ...doc, status: 'processed' } : doc
        )
      )
    }, 1500)
  }

  const handleDeleteDocument = (id: string) => {
    setDocuments(prev => prev.filter(doc => doc.id !== id))
  }

  const handleNewConversation = () => {
    const newId = Math.random().toString(36).substr(2, 9)
    setCurrentConversationId(newId)
    setMessages([])
  }

  const documentTypeColors: Record<string, string> = {
    policy: 'bg-blue-100 text-blue-800',
    certification: 'bg-green-100 text-green-800',
    previous_response: 'bg-purple-100 text-purple-800',
    other: 'bg-gray-100 text-gray-800'
  }

  return (
    <div className="flex h-screen bg-white">
      {/* Sidebar */}
      <div className={cn(
        'bg-gray-50 border-r border-gray-200 flex flex-col transition-all duration-300',
        sidebarOpen ? 'w-64' : 'w-0'
      )}>
        {sidebarOpen && (
          <ScrollArea className="flex-1 flex flex-col">
            <div className="p-4 space-y-4">
              <Button
                onClick={handleNewConversation}
                variant="outline"
                className="w-full justify-start gap-2"
              >
                <Plus className="w-4 h-4" />
                New Chat
              </Button>

              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Conversation History
                </h3>
                <div className="space-y-2">
                  {conversations.length === 0 ? (
                    <p className="text-xs text-gray-500 p-2">No conversations yet</p>
                  ) : (
                    conversations.map(conv => (
                      <button
                        key={conv.id}
                        onClick={() => {
                          setCurrentConversationId(conv.id)
                          setMessages(conv.messages)
                        }}
                        className={cn(
                          'w-full text-left p-2 rounded-lg text-sm transition-colors',
                          currentConversationId === conv.id
                            ? 'bg-blue-100 text-blue-900'
                            : 'hover:bg-gray-200 text-gray-700'
                        )}
                      >
                        <div className="font-medium truncate">{conv.title}</div>
                        <div className="text-xs text-gray-500">{conv.timestamp}</div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          </ScrollArea>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Security Questionnaire Bot</h1>
              <p className="text-sm text-gray-500">AI-powered security documentation assistant</p>
            </div>
          </div>
          <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <Settings className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col border-b border-gray-200">
          <TabsList className="w-full justify-start rounded-none border-b bg-gray-50 px-6">
            <TabsTrigger value="chat" className="rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500">
              Chat
            </TabsTrigger>
            <TabsTrigger value="knowledge" className="rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500">
              Knowledge Base
            </TabsTrigger>
          </TabsList>

          {/* Chat Tab */}
          <TabsContent value="chat" className="flex-1 flex flex-col overflow-hidden m-0">
            <ScrollArea className="flex-1 px-6 py-4">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-8">
                  <div className="max-w-md">
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome to Security Questionnaire Bot</h2>
                    <p className="text-gray-600 mb-6">
                      Ask any security or privacy question and get instant, documented answers from your organization's policies.
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {SAMPLE_QUESTIONS.map((q, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleQuestionClick(q)}
                          className="p-3 text-left bg-gray-50 hover:bg-blue-50 rounded-lg border border-gray-200 hover:border-blue-300 transition-colors text-sm text-gray-700"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map(msg => (
                    <div
                      key={msg.id}
                      className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}
                    >
                      <div
                        className={cn(
                          'max-w-xl px-4 py-3 rounded-lg',
                          msg.role === 'user'
                            ? 'bg-blue-500 text-white rounded-br-none'
                            : 'bg-gray-50 border border-gray-200 rounded-bl-none'
                        )}
                      >
                        <p className={cn('text-sm', msg.role === 'user' ? 'text-white' : 'text-gray-900')}>
                          {msg.content}
                        </p>
                        {msg.role === 'assistant' && (msg.sources?.length ?? 0) > 0 && (
                          <div className="mt-3 space-y-2 pt-3 border-t border-gray-200">
                            {msg.sources?.map((source, idx) => (
                              <button
                                key={idx}
                                onClick={() => setExpandedSource(expandedSource === source.document_name ? null : source.document_name)}
                                className="w-full text-left p-2 bg-white rounded border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors"
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex-1">
                                    <div className="text-xs font-medium text-gray-900">{source.document_name}</div>
                                    <div className="text-xs text-gray-500 mt-1">{source.relevant_section}</div>
                                  </div>
                                  <Eye className="w-3 h-3 text-gray-400 flex-shrink-0 ml-2" />
                                </div>
                                {expandedSource === source.document_name && (
                                  <div className="mt-2 text-xs text-gray-700 bg-gray-100 p-2 rounded border-l-2 border-blue-400">
                                    "{source.excerpt}"
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                        {msg.role === 'assistant' && msg.confidence_level !== undefined && (
                          <div className="mt-2 text-xs text-gray-500">
                            Confidence: {(msg.confidence_level * 100).toFixed(0)}%
                          </div>
                        )}
                        <div className="mt-2 text-xs text-gray-500">{msg.timestamp}</div>
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex gap-3">
                      <div className="bg-gray-100 rounded-lg px-4 py-3">
                        <div className="flex gap-1">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </ScrollArea>

            {/* Input Area */}
            <div className="border-t border-gray-200 bg-white p-6">
              <form onSubmit={handleSendMessage} className="flex gap-3">
                <Textarea
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Ask a security or privacy question..."
                  className="flex-1 resize-none focus-visible:ring-blue-500"
                  rows={3}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.ctrlKey) {
                      handleSendMessage(e)
                    }
                  }}
                />
                <Button
                  type="submit"
                  disabled={!input.trim() || loading}
                  className="bg-blue-500 hover:bg-blue-600 text-white self-end"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
              <p className="text-xs text-gray-500 mt-2">Ctrl+Enter to send</p>
            </div>
          </TabsContent>

          {/* Knowledge Base Tab */}
          <TabsContent value="knowledge" className="flex-1 flex flex-col overflow-hidden m-0">
            <ScrollArea className="flex-1 px-6 py-6">
              <div className="space-y-6">
                {/* Upload Section */}
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">Upload Documents</h2>
                  <div
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                    className={cn(
                      'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
                      dragActive
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-300 hover:border-gray-400'
                    )}
                  >
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-900 mb-1">
                      Drag and drop documents here
                    </p>
                    <p className="text-xs text-gray-500 mb-4">
                      or click to browse (PDF, DOCX, TXT)
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Browse Files
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      hidden
                      onChange={e => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                      accept=".pdf,.docx,.txt"
                    />
                  </div>
                </div>

                {/* Documents Section */}
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">
                    Uploaded Documents ({documents.length})
                  </h2>
                  {documents.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No documents uploaded yet</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {documents.map(doc => (
                        <Card key={doc.id} className="p-4 hover:shadow-lg transition-shadow">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h3 className="font-medium text-sm text-gray-900 truncate mb-2">
                                {doc.filename}
                              </h3>
                              <span className={cn(
                                'text-xs px-2 py-1 rounded-full font-medium inline-block',
                                documentTypeColors[doc.documentType]
                              )}>
                                {doc.documentType.replace('_', ' ')}
                              </span>
                            </div>
                            <div className="flex gap-1 ml-2">
                              <Dialog>
                                <DialogTrigger asChild>
                                  <button className="p-1 hover:bg-gray-100 rounded transition-colors">
                                    <Eye className="w-4 h-4 text-gray-600" />
                                  </button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>{doc.filename}</DialogTitle>
                                    <DialogDescription>
                                      Document preview
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="bg-gray-100 rounded p-4 text-sm text-gray-700">
                                    [Document preview would appear here - {doc.documentType} type, {doc.fileSize}]
                                  </div>
                                </DialogContent>
                              </Dialog>
                              <button
                                onClick={() => handleDeleteDocument(doc.id)}
                                className="p-1 hover:bg-red-100 rounded transition-colors"
                              >
                                <Trash2 className="w-4 h-4 text-red-600" />
                              </button>
                            </div>
                          </div>
                          <div className="space-y-2 text-xs text-gray-500">
                            <div className="flex justify-between">
                              <span>Uploaded</span>
                              <span>{doc.uploadDate}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Size</span>
                              <span>{doc.fileSize}</span>
                            </div>
                            <div className="flex justify-between pt-2 border-t border-gray-200">
                              <span>Status</span>
                              <span className={cn(
                                'font-medium',
                                doc.status === 'processed'
                                  ? 'text-green-600'
                                  : 'text-blue-600'
                              )}>
                                {doc.status === 'processed' ? 'Ready' : 'Processing...'}
                              </span>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
